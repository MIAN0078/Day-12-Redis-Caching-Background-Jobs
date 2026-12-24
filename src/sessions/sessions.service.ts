import { Injectable, NotFoundException } from '@nestjs/common';
import { SessionRepository } from './session.repository';

@Injectable()
export class SessionsService {
  constructor(private readonly sessions: SessionRepository) {}

  list(userId: string) {
    return this.sessions.listForUser(userId);
  }

  async revoke(userId: string, sessionId: string): Promise<{ revoked: true }> {
    const revoked = await this.sessions.revokeOneSession(sessionId, userId);
    if (!revoked) throw new NotFoundException('Session not found.');
    return { revoked: true };
  }
}
