import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { env } from '../../config/env.config';
import { PrismaService } from '../../prisma/prisma.service';
import { ipMatchesCidr, normalizeIp } from '../utils/ip-matcher';

interface CachedRules {
  loadedAt: number;
  allow: string[];
  block: string[];
}

const CACHE_TTL_MS = 30_000;

@Injectable()
export class IpRuleGuard implements CanActivate {
  private cache: CachedRules | null = null;
  private readonly breakGlassCidrs: string[];

  constructor(private readonly prisma: PrismaService) {
    this.breakGlassCidrs = env.BREAK_GLASS_IPS.split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }

  invalidateCache(): void {
    this.cache = null;
  }

  private async getRules(): Promise<CachedRules> {
    const now = Date.now();
    if (this.cache && now - this.cache.loadedAt < CACHE_TTL_MS) {
      return this.cache;
    }

    const rows = await this.prisma.ipRule.findMany({
      select: { cidrOrIp: true, ruleType: true },
    });

    const allow: string[] = [];
    const block: string[] = [];
    for (const r of rows) {
      if (r.ruleType === 'ALLOW') allow.push(r.cidrOrIp);
      else if (r.ruleType === 'BLOCK') block.push(r.cidrOrIp);
    }

    this.cache = { loadedAt: now, allow, block };
    return this.cache;
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<FastifyRequest>();
    const url = req.url ?? '';

    if (url.startsWith('/api/health')) {
      return true;
    }

    const clientIp = normalizeIp(req.ip || '');
    if (!clientIp) return true;

    // Break-glass allowlist from environment variable
    if (this.breakGlassCidrs.some((cidr) => ipMatchesCidr(clientIp, cidr))) {
      return true;
    }

    const rules = await this.getRules();
    if (rules.block.length === 0 && rules.allow.length === 0) {
      return true;
    }

    if (rules.block.some((cidr) => ipMatchesCidr(clientIp, cidr))) {
      throw new ForbiddenException('Access denied by IP security policy');
    }

    if (rules.allow.length > 0 && !rules.allow.some((cidr) => ipMatchesCidr(clientIp, cidr))) {
      throw new ForbiddenException('Access denied: IP address is not in allowlist');
    }

    return true;
  }
}
