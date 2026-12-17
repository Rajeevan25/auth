import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { OrgDirectoryController } from './org-directory.controller';
import { UsersController } from './users.controller';
import { UsersRepository } from './users.repository';
import { UsersService } from './users.service';

@Module({
  imports: [AuthModule],
  controllers: [UsersController, OrgDirectoryController],
  providers: [UsersService, UsersRepository],
  exports: [UsersService, UsersRepository],
})
export class UsersModule {}
