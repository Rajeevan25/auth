import { Global, Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthGuard } from './auth.guard';
import { PermissionCacheService } from './permission-cache.service';
import { RolesGuard } from './roles.guard';
import { AuthService } from './auth.service';
import { TokenService } from './token.service';
import { UserRepository } from './user.repository';
import { TokenRepository } from './token.repository';

@Global()
@Module({
  controllers: [AuthController],
  providers: [
    AuthGuard,
    RolesGuard,
    PermissionCacheService,
    AuthService,
    TokenService,
    UserRepository,
    TokenRepository,
  ],
  exports: [
    AuthGuard,
    RolesGuard,
    PermissionCacheService,
    AuthService,
    TokenService,
    UserRepository,
  ],
})
export class AuthModule {}
