import { Injectable } from '@nestjs/common';
import { PermissionScope } from '@prisma/client';

interface CachedPermissions {
  loadedAt: number;
  perms: Map<string, PermissionScope>;
}

const PERM_CACHE_TTL_MS = 30_000;

@Injectable()
export class PermissionCacheService {
  private readonly cache = new Map<string, CachedPermissions>();

  get(userId: string, role: string): Map<string, PermissionScope> | null {
    const key = `${userId}:${role}`;
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() - entry.loadedAt >= PERM_CACHE_TTL_MS) {
      this.cache.delete(key);
      return null;
    }
    return entry.perms;
  }

  set(userId: string, role: string, perms: Map<string, PermissionScope>): void {
    this.cache.set(`${userId}:${role}`, {
      loadedAt: Date.now(),
      perms,
    });
  }

  invalidateUser(userId: string): void {
    const prefix = `${userId}:`;
    for (const key of this.cache.keys()) {
      if (key.startsWith(prefix)) {
        this.cache.delete(key);
      }
    }
  }

  invalidateUsers(userIds: string[]): void {
    for (const userId of userIds) {
      this.invalidateUser(userId);
    }
  }

  invalidateAll(): void {
    this.cache.clear();
  }
}
