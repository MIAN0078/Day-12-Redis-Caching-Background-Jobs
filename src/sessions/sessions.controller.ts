import { Controller, Delete, Get, Param, ParseUUIDPipe, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../common/types/authenticated-user';
import { SessionsService } from './sessions.service';

@ApiTags('sessions')
@ApiBearerAuth()
@Controller({ path: 'sessions', version: '1' })
@UseGuards(JwtAuthGuard)
export class SessionsController {
  constructor(private readonly sessions: SessionsService) {}

  @Get()
  @ApiOperation({ summary: 'List this user’s active and revoked sessions' })
  list(@Req() request: Request & { user: AuthenticatedUser }) {
    return this.sessions.list(request.user.id);
  }

  @Delete(':sessionId')
  @ApiOperation({ summary: 'Revoke one of this user’s sessions' })
  revoke(
    @Req() request: Request & { user: AuthenticatedUser },
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ) {
    return this.sessions.revoke(request.user.id, sessionId);
  }
}
