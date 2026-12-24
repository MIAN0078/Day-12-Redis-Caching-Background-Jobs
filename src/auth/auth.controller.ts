import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { AuthenticatedUser } from '../common/types/authenticated-user';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AuthService } from './auth.service';
import { CsrfService } from './csrf.service';
import { LoginDto } from './dto/login.dto';
import { SignupDto } from './dto/signup.dto';

type AuthRequest = Request & {
  cookies?: Record<string, string>;
  user?: AuthenticatedUser;
};

@ApiTags('authentication')
@Controller({ path: 'auth', version: '1' })
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly csrf: CsrfService,
    private readonly config: ConfigService,
  ) {}

  @Post('signup')
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Create a user account; role is assigned as USER by the server' })
  async signup(@Body() dto: SignupDto, @Res({ passthrough: true }) response: Response) {
    const result = await this.auth.signup(dto);
    this.setAuthCookies(response, result.refreshToken);
    return { accessToken: result.accessToken, user: result.user };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Authenticate with email and password' })
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) response: Response) {
    const result = await this.auth.login(dto);
    this.setAuthCookies(response, result.refreshToken);
    return { accessToken: result.accessToken, user: result.user };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Rotate the refresh token stored in the HttpOnly cookie' })
  async refresh(@Req() request: AuthRequest, @Res({ passthrough: true }) response: Response) {
    this.assertCsrf(request);
    const token = request.cookies?.[this.cookieName()];
    if (!token) throw new UnauthorizedException('Refresh token is required.');
    const result = await this.auth.refresh(token);
    this.setAuthCookies(response, result.refreshToken);
    return { accessToken: result.accessToken, user: result.user };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoke the current refresh-token session' })
  async logout(@Req() request: AuthRequest, @Res({ passthrough: true }) response: Response) {
    const token = request.cookies?.[this.cookieName()];
    if (token) this.assertCsrf(request);
    const result = await this.auth.logout(token);
    this.clearAuthCookies(response);
    return result;
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke all sessions belonging to the authenticated user' })
  async logoutAll(@Req() request: AuthRequest, @Res({ passthrough: true }) response: Response) {
    this.assertCsrf(request);
    const result = await this.auth.logoutAll(request.user!.id);
    this.clearAuthCookies(response);
    return result;
  }

  private assertCsrf(request: AuthRequest): void {
    const cookieName = `${this.cookieName()}_csrf`;
    if (!this.csrf.isValid(request.cookies?.[cookieName], request.header('x-csrf-token'))) {
      throw new UnauthorizedException('Valid CSRF token is required.');
    }
  }

  private setAuthCookies(response: Response, refreshToken: string): void {
    const baseOptions = this.cookieOptions();
    response.cookie(this.cookieName(), refreshToken, {
      ...baseOptions,
      httpOnly: true,
      maxAge: this.refreshCookieMaxAge(),
    });
    response.cookie(`${this.cookieName()}_csrf`, this.csrf.issue(), {
      ...baseOptions,
      httpOnly: false,
      maxAge: this.refreshCookieMaxAge(),
    });
  }

  private clearAuthCookies(response: Response): void {
    response.clearCookie(this.cookieName(), { ...this.cookieOptions(), httpOnly: true });
    response.clearCookie(`${this.cookieName()}_csrf`, {
      ...this.cookieOptions(),
      httpOnly: false,
    });
  }

  private cookieOptions() {
    const domain = this.config.get<string>('REFRESH_COOKIE_DOMAIN');
    return {
      path: '/api/v1/auth',
      secure: this.config.get<string>('REFRESH_COOKIE_SECURE') === 'true',
      sameSite: this.config.get<'strict' | 'lax' | 'none'>('REFRESH_COOKIE_SAME_SITE') ?? 'strict',
      ...(domain ? { domain } : {}),
    };
  }

  private cookieName(): string {
    return this.config.get<string>('REFRESH_COOKIE_NAME') ?? 'refresh_token';
  }

  private refreshCookieMaxAge(): number {
    const ttl = this.config.get<string>('JWT_REFRESH_TTL') ?? '7d';
    const match = /^(\d+)(s|m|h|d)$/.exec(ttl);
    if (!match) throw new Error('Invalid JWT_REFRESH_TTL.');
    const scale = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[
      match[2] as 's' | 'm' | 'h' | 'd'
    ];
    return Number(match[1]) * scale;
  }
}
