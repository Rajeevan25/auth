import { describe, it, expect } from 'vitest';
import {
  getRoleRedirect,
  canRoleAccessPath,
  resolvePostLoginRedirect,
} from './routeAccess';

describe('routeAccess', () => {
  describe('getRoleRedirect', () => {
    it('returns role-specific dashboard for known roles', () => {
      expect(getRoleRedirect('SUPER_ADMIN')).toBe('/super-admin/dashboard');
      expect(getRoleRedirect('ADMIN')).toBe('/admin/dashboard');
      expect(getRoleRedirect('HR_MANAGER')).toBe('/hr/dashboard');
      expect(getRoleRedirect('FINANCE_MANAGER')).toBe('/finance/dashboard');
      expect(getRoleRedirect('EMPLOYEE')).toBe('/employee/dashboard');
    });

    it('falls back to /dashboard for unknown roles', () => {
      expect(getRoleRedirect('UNKNOWN_ROLE')).toBe('/dashboard');
    });
  });

  describe('canRoleAccessPath', () => {
    it('allows any authenticated role on general protected routes', () => {
      expect(canRoleAccessPath('EMPLOYEE', '/profile')).toBe(true);
      expect(canRoleAccessPath('FINANCE_EXECUTIVE', '/employee/leave')).toBe(true);
      expect(canRoleAccessPath('EMPLOYEE', '/workspace')).toBe(true);
      expect(canRoleAccessPath('EMPLOYEE', '/projects')).toBe(true);
      expect(canRoleAccessPath('EMPLOYEE', '/teams')).toBe(true);
      expect(canRoleAccessPath('EMPLOYEE', '/tasks')).toBe(true);
    });

    it('enforces role restrictions on role-specific routes', () => {
      expect(canRoleAccessPath('EMPLOYEE', '/admin/dashboard')).toBe(false);
      expect(canRoleAccessPath('ADMIN', '/admin/dashboard')).toBe(true);
      expect(canRoleAccessPath('ADMIN', '/admin/org')).toBe(true);
      expect(canRoleAccessPath('ADMIN', '/admin/access')).toBe(true);
      expect(canRoleAccessPath('ADMIN', '/admin/security')).toBe(true);
      expect(canRoleAccessPath('ADMIN', '/admin/config')).toBe(true);
      expect(canRoleAccessPath('ADMIN', '/admin/data')).toBe(true);
      expect(canRoleAccessPath('EMPLOYEE', '/admin/org')).toBe(false);
      expect(canRoleAccessPath('ADMIN', '/super-admin/dashboard')).toBe(false);
      expect(canRoleAccessPath('SUPER_ADMIN', '/super-admin/dashboard')).toBe(true);
      expect(canRoleAccessPath('ADMIN', '/super-admin/users-pulse')).toBe(false);
      expect(canRoleAccessPath('SUPER_ADMIN', '/super-admin/users-pulse')).toBe(true);
      expect(canRoleAccessPath('ADMIN', '/super-admin/settings')).toBe(false);
      expect(canRoleAccessPath('SUPER_ADMIN', '/super-admin/settings')).toBe(true);
      expect(canRoleAccessPath('ADMIN', '/super-admin/ops')).toBe(false);
      expect(canRoleAccessPath('SUPER_ADMIN', '/super-admin/ops')).toBe(true);
      expect(canRoleAccessPath('ADMIN', '/super-admin/roles')).toBe(false);
      expect(canRoleAccessPath('SUPER_ADMIN', '/super-admin/roles')).toBe(true);
      expect(canRoleAccessPath('ADMIN', '/organization/system-roles')).toBe(false);
      expect(canRoleAccessPath('SUPER_ADMIN', '/organization/system-roles')).toBe(true);
      expect(canRoleAccessPath('EMPLOYEE', '/organization/custom-roles')).toBe(false);
      expect(canRoleAccessPath('HR_MANAGER', '/organization/custom-roles')).toBe(false);
      expect(canRoleAccessPath('ADMIN', '/organization/custom-roles')).toBe(true);
      expect(canRoleAccessPath('SUPER_ADMIN', '/organization/custom-roles')).toBe(true);
      expect(canRoleAccessPath('HR_EXECUTIVE', '/hr/payroll')).toBe(true);
      expect(canRoleAccessPath('HR_EXECUTIVE', '/hr/recruitment')).toBe(false);
    });

    it('supports permission-based access checks on /admin/audit and /users/:id', () => {
      expect(canRoleAccessPath('EMPLOYEE', '/admin/audit')).toBe(false);
      expect(canRoleAccessPath('EMPLOYEE', '/admin/audit', { 'admin.audit.read': 'ALL' })).toBe(true);
      expect(canRoleAccessPath('EMPLOYEE', '/users/123')).toBe(false);
      expect(canRoleAccessPath('EMPLOYEE', '/users/123', { 'users.directory.read': 'ALL' })).toBe(true);
    });

    it('returns false for unknown or public-only paths', () => {
      expect(canRoleAccessPath('ADMIN', '/nonexistent')).toBe(false);
      expect(canRoleAccessPath('ADMIN', '/unauthorized')).toBe(false);
      expect(canRoleAccessPath('ADMIN', '/login')).toBe(false);
    });
  });

  describe('resolvePostLoginRedirect', () => {
    it('falls back to role dashboard when from is missing', () => {
      expect(resolvePostLoginRedirect(undefined, 'HR_MANAGER')).toBe('/hr/dashboard');
      expect(resolvePostLoginRedirect(null, 'EMPLOYEE')).toBe('/employee/dashboard');
    });

    it('redirects to from when the user role is authorized for that path', () => {
      expect(resolvePostLoginRedirect('/hr/payroll', 'HR_MANAGER')).toBe('/hr/payroll');
      expect(resolvePostLoginRedirect('/profile', 'EMPLOYEE')).toBe('/profile');
      expect(resolvePostLoginRedirect('/hr/payroll?tab=run', 'ADMIN')).toBe('/hr/payroll?tab=run');
    });

    it('falls back to role dashboard when from is unauthorized for the logged-in role', () => {
      expect(resolvePostLoginRedirect('/admin/dashboard', 'EMPLOYEE')).toBe('/employee/dashboard');
      expect(resolvePostLoginRedirect('/super-admin/dashboard', 'ADMIN')).toBe('/admin/dashboard');
      expect(resolvePostLoginRedirect('/finance/payroll', 'RECRUITER')).toBe('/recruitment');
    });

    it('ignores unsafe, auth, error, or unknown paths', () => {
      expect(resolvePostLoginRedirect('https://evil.com', 'ADMIN')).toBe('/admin/dashboard');
      expect(resolvePostLoginRedirect('//evil.com', 'ADMIN')).toBe('/admin/dashboard');
      expect(resolvePostLoginRedirect('/unauthorized', 'EMPLOYEE')).toBe('/employee/dashboard');
      expect(resolvePostLoginRedirect('/login', 'ADMIN')).toBe('/admin/dashboard');
      expect(resolvePostLoginRedirect('/does-not-exist', 'MANAGER')).toBe('/manager/team');
    });

    it('uses role defaultRoute as landing fallback when safe and rejects unsafe defaultRoute', () => {
      expect(
        resolvePostLoginRedirect(undefined, 'EMPLOYEE', '/hr/workforce/rostering'),
      ).toBe('/hr/workforce/rostering');
      expect(
        resolvePostLoginRedirect(null, 'EMPLOYEE', '/admin/audit'),
      ).toBe('/admin/audit');
      expect(
        resolvePostLoginRedirect(undefined, 'EMPLOYEE', 'https://evil.com'),
      ).toBe('/employee/dashboard');
      expect(
        resolvePostLoginRedirect(undefined, 'EMPLOYEE', '//evil.com/phish'),
      ).toBe('/employee/dashboard');
      expect(
        resolvePostLoginRedirect(undefined, 'EMPLOYEE', '/login'),
      ).toBe('/employee/dashboard');
      expect(
        getRoleRedirect('EMPLOYEE', '/hr/assets'),
      ).toBe('/hr/assets');
    });
  });
});
