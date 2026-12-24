import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import * as argon2 from 'argon2';
import { SessionRepository } from '../sessions/session.repository';
import { UserRepository } from '../users/user.repository';

interface TokenClaims {
  sub: string;
  sid: string;
  roles: string[];
  permissions: string[];
  jti?: string;
  iat?: number;
  exp?: number;
}

@Injectable()
export class AuthService {
  private readonly failedLogins = new Map<string, { count: number; lockedUntil: number }>();

  constructor(
    private readonly users: UserRepository,
    private readonly sessions: SessionRepository,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async signup(input: { email: string; password: string; displayName?: string }) {
    const email = input.email.trim().toLowerCase();
    const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
    let user: Awaited<ReturnType<UserRepository['createWithDefaultRole']>>;
    try {
      user = await this.users.createWithDefaultRole({
        email,
        passwordHash,
        displayName: input.displayName,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('An account with this email already exists.');
      }
      throw error;
    }
    return this.issueNewSession(user);
  }

  async login(input: { email: string; password: string }) {
    const email = input.email.trim().toLowerCase();
    const now = Date.now();
    const failure = this.failedLogins.get(email);
    if (failure && failure.lockedUntil > now) {
      throw new UnauthorizedException('Invalid email or password.');
    }
    if (failure && failure.lockedUntil <= now) this.failedLogins.delete(email);
    const user = await this.users.findByEmail(email);
    const valid =
      user?.isActive === true &&
      (await argon2.verify(user.passwordHash, input.password).catch(() => false));
    if (!valid || !user) {
      this.recordFailedLogin(email);
      throw new UnauthorizedException('Invalid email or password.');
    }
    this.failedLogins.delete(email);
    const publicUser = await this.users.findById(user.id);
    if (!publicUser) throw new UnauthorizedException('Invalid email or password.');
    return this.issueNewSession(publicUser);
  }

  async refresh(rawToken: string) {
    const claims = await this.verifyRefreshToken(rawToken);
    const tokenId = claims.jti;
    if (!tokenId) throw new UnauthorizedException('Invalid refresh token.');
    const stored = await this.sessions.findToken(tokenId);
    if (!stored || stored.userId !== claims.sub || stored.sessionId !== claims.sid) {
      throw new UnauthorizedException('Invalid refresh token.');
    }
    if (
      stored.revokedAt ||
      stored.replacedById ||
      !this.safeHashEquals(stored.tokenHash, this.hashToken(rawToken))
    ) {
      await this.sessions.revokeFamily(claims.sid, claims.sub, true);
      throw new UnauthorizedException('Refresh token reuse detected; session revoked.');
    }
    const user = await this.users.findById(claims.sub);
    if (!user?.isActive) {
      await this.sessions.revokeFamily(claims.sid, claims.sub);
      throw new UnauthorizedException('Invalid refresh token.');
    }

    const issued = await this.createTokenPair(user, claims.sid);
    const rotated = await this.sessions.rotate(tokenId, {
      id: issued.refreshId,
      sessionId: claims.sid,
      userId: user.id,
      tokenHash: this.hashToken(issued.refreshToken),
      expiresAt: issued.refreshExpiresAt,
    });
    if (!rotated) {
      await this.sessions.revokeFamily(claims.sid, claims.sub, true);
      throw new UnauthorizedException('Refresh token reuse detected; session revoked.');
    }
    return {
      accessToken: issued.accessToken,
      refreshToken: issued.refreshToken,
      user: this.publicUser(user),
    };
  }

  async logout(refreshToken?: string): Promise<{ loggedOut: true }> {
    if (refreshToken) {
      let claims: TokenClaims;
      try {
        claims = await this.verifyRefreshToken(refreshToken);
      } catch (error) {
        if (error instanceof UnauthorizedException) return { loggedOut: true };
        throw error;
      }
      if (claims.sid) await this.sessions.revokeFamily(claims.sid, claims.sub);
    }
    return { loggedOut: true };
  }

  async logoutAll(userId: string): Promise<{ loggedOut: true }> {
    await this.sessions.revokeAll(userId);
    return { loggedOut: true };
  }

  private async issueNewSession(
    user: NonNullable<Awaited<ReturnType<UserRepository['findById']>>>,
  ) {
    const sessionId = randomUUID();
    const issued = await this.createTokenPair(user, sessionId);
    await this.sessions.create({
      id: issued.refreshId,
      sessionId,
      userId: user.id,
      tokenHash: this.hashToken(issued.refreshToken),
      expiresAt: issued.refreshExpiresAt,
    });
    return {
      accessToken: issued.accessToken,
      refreshToken: issued.refreshToken,
      user: this.publicUser(user),
    };
  }

  private async createTokenPair(
    user: NonNullable<Awaited<ReturnType<UserRepository['findById']>>>,
    sessionId: string,
  ) {
    const roles = user.userRoles.map(({ role }) => role.name);
    const permissions = [
      ...new Set(
        user.userRoles.flatMap(({ role }) =>
          role.permissions.map(({ permission }) => permission.name),
        ),
      ),
    ];
    const accessClaims = { sub: user.id, sid: sessionId, roles, permissions };
    const refreshId = randomUUID();
    const accessToken = await this.jwt.signAsync(accessClaims, {
      secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      expiresIn: this.ttlSeconds(this.config.get<string>('JWT_ACCESS_TTL') ?? '15m'),
    });
    const refreshToken = await this.jwt.signAsync(
      { ...accessClaims, jti: refreshId },
      {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
        expiresIn: this.ttlSeconds(this.config.get<string>('JWT_REFRESH_TTL') ?? '7d'),
      },
    );
    const refreshExpiresAt = new Date(
      Date.now() + this.ttlSeconds(this.config.get<string>('JWT_REFRESH_TTL') ?? '7d') * 1000,
    );
    return { accessToken, refreshToken, refreshId, refreshExpiresAt };
  }

  async verifyRefreshToken(token: string): Promise<TokenClaims> {
    try {
      return await this.jwt.verifyAsync<TokenClaims>(token, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token.');
    }
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private safeHashEquals(stored: string, computed: string): boolean {
    const storedBuffer = Buffer.from(stored, 'hex');
    const computedBuffer = Buffer.from(computed, 'hex');
    return (
      storedBuffer.length === computedBuffer.length && timingSafeEqual(storedBuffer, computedBuffer)
    );
  }

  private ttlSeconds(value: string): number {
    const match = /^(\d+)(s|m|h|d)$/.exec(value);
    if (!match) throw new Error('JWT TTL must use seconds, minutes, hours, or days (e.g. 15m).');
    const amount = Number(match[1]);
    const unitSeconds = { s: 1, m: 60, h: 3600, d: 86400 }[match[2] as 's' | 'm' | 'h' | 'd'];
    const seconds = amount * unitSeconds;
    if (!Number.isSafeInteger(seconds) || seconds < 1) throw new Error('Invalid JWT TTL.');
    return seconds;
  }

  private publicUser(user: NonNullable<Awaited<ReturnType<UserRepository['findById']>>>) {
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      roles: user.userRoles.map(({ role }) => role.name),
    };
  }

  private recordFailedLogin(email: string): void {
    const maxFailures = this.config.get<number>('LOGIN_MAX_FAILURES') ?? 5;
    const lockoutSeconds = this.config.get<number>('LOGIN_LOCKOUT_SECONDS') ?? 300;
    const now = Date.now();
    const current = this.failedLogins.get(email);
    const count = (current?.count ?? 0) + 1;
    if (count >= maxFailures) {
      this.failedLogins.set(email, {
        count,
        lockedUntil: now + lockoutSeconds * 1000,
      });
    } else {
      this.failedLogins.set(email, { count, lockedUntil: 0 });
    }
  }
}
