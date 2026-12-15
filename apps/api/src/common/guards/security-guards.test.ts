import { jest } from '@jest/globals';
import {
  ForbiddenException,
  HttpException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ipMatchesCidr } from '../utils/ip-matcher';
import { IpRuleGuard } from './ip-rule.guard';
import { MaintenanceGuard } from './maintenance.guard';
import { DynamicRateLimitGuard } from './dynamic-rate-limit.guard';
import { FeatureFlagGuard } from './feature-flag.guard';
import { PermissionsGuard } from '../../auth/permissions.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { signAccessToken } from '../../utils/token.utils';

function makeContext(req: Record<string, unknown>, replyHeaders: Record<string, string> = {}) {
  return {
    switchToHttp: () => ({
      getRequest: () => req,
      getResponse: () => ({
        header: (k: string, v: string) => {
          replyHeaders[k] = v;
        },
      }),
    }),
    getHandler: () => () => undefined,
    getClass: () => class TestController {},
  } as any;
}

describe('Security Guards & IP Matcher', () => {
  describe('ipMatchesCidr', () => {
    it('matches exact IPv4, IPv4 CIDR, and IPv4-mapped IPv6', () => {
      expect(ipMatchesCidr('192.168.1.50', '192.168.1.50')).toBe(true);
      expect(ipMatchesCidr('192.168.1.50', '192.168.1.0/24')).toBe(true);
      expect(ipMatchesCidr('::ffff:10.0.0.5', '10.0.0.0/8')).toBe(true);
      expect(ipMatchesCidr('172.16.0.1', '10.0.0.0/8')).toBe(false);
    });
  });

  describe('IpRuleGuard', () => {
    it('blocks matching BLOCK rule and enforces ALLOW allowlist', async () => {
      const guard = new IpRuleGuard({
        ipRule: {
          findMany: jest.fn<any>().mockResolvedValue([
            { cidrOrIp: '203.0.113.0/24', ruleType: 'BLOCK' },
            { cidrOrIp: '10.0.0.0/8', ruleType: 'ALLOW' },
          ]),
        },
      } as any);

      await expect(guard.canActivate(makeContext({ url: '/api/users', ip: '203.0.113.42' }))).rejects.toThrow(
        ForbiddenException,
      );
      await expect(guard.canActivate(makeContext({ url: '/api/users', ip: '198.51.100.2' }))).rejects.toThrow(
        ForbiddenException,
      );
      await expect(guard.canActivate(makeContext({ url: '/api/users', ip: '10.1.2.3' }))).resolves.toBe(true);
      await expect(guard.canActivate(makeContext({ url: '/api/health', ip: '203.0.113.42' }))).resolves.toBe(
        true,
      );
    });
  });

  describe('MaintenanceGuard', () => {
    it('returns 503 + Retry-After for employees, allows ADMIN and /api/auth/login', async () => {
      const guard = new MaintenanceGuard({
        systemSetting: {
          findUnique: jest.fn<any>().mockResolvedValue({
            value: { enabled: true, message: 'Upgrading DB', retryAfterSeconds: 120 },
          }),
        },
      } as any);

      const headers: Record<string, string> = {};
      const empToken = signAccessToken({ userId: 'u1', email: 'e@x.com', name: 'Emp', role: 'EMPLOYEE' });
      await expect(
        guard.canActivate(
          makeContext({ url: '/api/leave', headers: { authorization: `Bearer ${empToken}` } }, headers),
        ),
      ).rejects.toThrow(ServiceUnavailableException);
      expect(headers['Retry-After']).toBe('120');

      const adminToken = signAccessToken({ userId: 'a1', email: 'a@x.com', name: 'Admin', role: 'ADMIN' });
      await expect(
        guard.canActivate(
          makeContext({ url: '/api/admin/dashboard', headers: { authorization: `Bearer ${adminToken}` } }),
        ),
      ).resolves.toBe(true);

      await expect(
        guard.canActivate(makeContext({ url: '/api/auth/login', headers: {} })),
      ).resolves.toBe(true);
    });

    it('immediately reflects state changes after static invalidateCache()', async () => {
      MaintenanceGuard.invalidateCache();
      const findUnique = jest
        .fn<any>()
        .mockResolvedValueOnce({ value: { enabled: true, message: 'Down' } })
        .mockResolvedValueOnce({ value: { enabled: false } });
      const guard = new MaintenanceGuard({ systemSetting: { findUnique } } as any);
      const empToken = signAccessToken({ userId: 'u1', email: 'e@x.com', name: 'Emp', role: 'EMPLOYEE' });

      await expect(
        guard.canActivate(
          makeContext({ url: '/api/tasks', headers: { authorization: `Bearer ${empToken}` } }),
        ),
      ).rejects.toThrow(ServiceUnavailableException);

      MaintenanceGuard.invalidateCache();

      await expect(
        guard.canActivate(
          makeContext({ url: '/api/tasks', headers: { authorization: `Bearer ${empToken}` } }),
        ),
      ).resolves.toBe(true);
      expect(findUnique).toHaveBeenCalledTimes(2);
    });
  });

  describe('DynamicRateLimitGuard', () => {
    it('enforces authLoginRpm and exempts /api/health', async () => {
      DynamicRateLimitGuard.invalidateCache();
      DynamicRateLimitGuard.resetBuckets();
      const guard = new DynamicRateLimitGuard({
        systemSetting: {
          findUnique: jest.fn<any>().mockResolvedValue({
            value: { globalRpm: 120, authLoginRpm: 3, apiBurstLimit: 30, enforceStrictIpThrottling: false },
          }),
        },
      } as any);

      for (let i = 0; i < 3; i++) {
        await expect(
          guard.canActivate(makeContext({ url: '/api/auth/login', ip: '198.51.100.10' })),
        ).resolves.toBe(true);
      }

      const headers: Record<string, string> = {};
      await expect(
        guard.canActivate(makeContext({ url: '/api/auth/login', ip: '198.51.100.10' }, headers)),
      ).rejects.toThrow(HttpException);
      expect(headers['Retry-After']).toBe('60');

      await expect(
        guard.canActivate(makeContext({ url: '/api/health/system-status', ip: '198.51.100.10' })),
      ).resolves.toBe(true);
    });
  });

  describe('FeatureFlagGuard', () => {
    it('blocks disabled modules for employees while allowing SUPER_ADMIN', async () => {
      FeatureFlagGuard.invalidateCache();
      const guard = new FeatureFlagGuard({
        systemSetting: {
          findUnique: jest.fn<any>().mockResolvedValue({
            value: { recruitment: false, payroll: true },
          }),
        },
      } as any);

      const empToken = signAccessToken({ userId: 'u1', email: 'e@x.com', name: 'Emp', role: 'EMPLOYEE' });
      const superToken = signAccessToken({ userId: 'sa1', email: 'sa@x.com', name: 'SA', role: 'SUPER_ADMIN' });

      await expect(
        guard.canActivate(
          makeContext({ url: '/api/recruitment/jobs', headers: { authorization: `Bearer ${empToken}` } }),
        ),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        guard.canActivate(
          makeContext({ url: '/api/recruitment/jobs', headers: { authorization: `Bearer ${superToken}` } }),
        ),
      ).resolves.toBe(true);

      await expect(
        guard.canActivate(
          makeContext({ url: '/api/payroll/runs', headers: { authorization: `Bearer ${empToken}` } }),
        ),
      ).resolves.toBe(true);
    });
  });

  describe('PermissionsGuard', () => {
    it('enforces @RequirePermissions and respects @Public()', async () => {
      const reflector = new Reflector();
      const prisma = {
        rolePermission: {
          findMany: jest.fn<any>().mockResolvedValue([{ permission: { key: 'payroll.read' } }]),
        },
        userRoleAssignment: { findMany: jest.fn<any>().mockResolvedValue([]) },
      } as any;
      const guard = new PermissionsGuard(reflector, prisma);

      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key) => {
        if (key === 'isPublic') return false;
        if (key === 'permissions') return ['payroll.run'];
        return undefined;
      });

      await expect(
        guard.canActivate(makeContext({ user: { userId: 'u1', role: 'HR_EXECUTIVE' }, headers: {} })),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        guard.canActivate(makeContext({ user: { userId: 'sa1', role: 'SUPER_ADMIN' }, headers: {} })),
      ).resolves.toBe(true);

      await expect(
        guard.canActivate(makeContext({ headers: {} })),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('grants access to EMPLOYEE via assigned custom role permission and supports @RequireAnyPermission', async () => {
      const reflector = new Reflector();
      const prisma = {
        rolePermission: { findMany: jest.fn<any>().mockResolvedValue([]) },
        userRoleAssignment: {
          findMany: jest.fn<any>().mockResolvedValue([
            { role: { permissions: [{ permission: { key: 'payroll.read' }, scope: 'ALL' }] } },
          ]),
        },
      } as any;
      const guard = new PermissionsGuard(reflector, prisma);

      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key) => {
        if (key === 'isPublic') return false;
        if (key === 'permissions') return ['payroll.read', 'payroll.approve'];
        if (key === 'permissionMode') return 'any';
        return undefined;
      });

      await expect(
        guard.canActivate(makeContext({ user: { userId: 'emp-1', role: 'EMPLOYEE' }, headers: {} })),
      ).resolves.toBe(true);
    });
  });

  describe('RolesGuard + StrictRoles', () => {
    it('defers @Roles to PermissionsGuard when @RequirePermissions is set, but enforces @StrictRoles', () => {
      const reflector = new Reflector();
      const guard = new RolesGuard(reflector);

      // Permission-gated route defers to PermissionsGuard
      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key) => {
        if (key === 'strictRoles') return undefined;
        if (key === 'permissions') return ['payroll.read'];
        if (key === 'roles') return ['HR_MANAGER'];
        return undefined;
      });
      expect(guard.canActivate(makeContext({ user: { userId: 'e1', role: 'EMPLOYEE' } }))).toBe(true);

      // StrictRoles blocks non-ADMIN even if permissions are present
      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key) => {
        if (key === 'strictRoles') return ['ADMIN', 'SUPER_ADMIN'];
        if (key === 'permissions') return ['admin.roles.write'];
        return undefined;
      });
      expect(() =>
        guard.canActivate(makeContext({ user: { userId: 'hr1', role: 'HR_MANAGER' } })),
      ).toThrow(ForbiddenException);
      expect(
        guard.canActivate(makeContext({ user: { userId: 'a1', role: 'ADMIN' } })),
      ).toBe(true);
    });
  });
});
