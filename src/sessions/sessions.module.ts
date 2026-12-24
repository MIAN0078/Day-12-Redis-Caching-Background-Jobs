import { Module } from '@nestjs/common';
import { SessionRepository } from './session.repository';
import { SessionsController } from './sessions.controller';
import { SessionsService } from './sessions.service';

@Module({
  controllers: [SessionsController],
  providers: [SessionRepository, SessionsService],
  exports: [SessionRepository, SessionsService],
})
export class SessionsModule {}
