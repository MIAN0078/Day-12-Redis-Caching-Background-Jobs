import { Body, Controller, Get, Patch, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AuthenticatedUser } from '../common/types/authenticated-user';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UsersService } from './users.service';

@ApiTags('users')
@ApiBearerAuth()
@Controller({ path: 'users', version: '1' })
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'Get the authenticated user profile' })
  me(@Req() request: Request & { user: AuthenticatedUser }) {
    return this.users.getProfile(request.user.id);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update the authenticated user profile' })
  updateMe(@Req() request: Request & { user: AuthenticatedUser }, @Body() dto: UpdateProfileDto) {
    return this.users.updateProfile(request.user.id, dto.displayName);
  }

  @Get()
  @UseGuards(RolesGuard, PermissionsGuard)
  @Roles('ADMIN')
  @ApiOperation({ summary: 'List all users (administrators only)' })
  list() {
    return this.users.list();
  }
}
