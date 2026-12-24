import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../src/prisma/prisma.service';
import { AppModule } from '../src/app.module';
import { configureApi } from '../src/common/bootstrap';
import { AddressInfo } from 'node:net';
import * as argon2 from 'argon2';

type ApiResult<T> = { success: boolean; data: T };
type AuthResult = { accessToken: string; user: { id: string; email: string; roles: string[] } };

describe('Authentication and RBAC API (PostgreSQL integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let baseUrl: string;
  const credentials = {
    email: 'day10-e2e-admin@example.test',
    password: 'Strong-Integration-Password-42!',
  };

  async function request<T>(
    path: string,
    init: RequestInit = {},
  ): Promise<{ response: globalThis.Response; body: ApiResult<T> }> {
    const response = await fetch(`${baseUrl}${path}`, init);
    const body = (await response.json()) as ApiResult<T>;
    return { response, body };
  }

  function cookiesFrom(response: globalThis.Response): Map<string, string> {
    const cookies = new Map<string, string>();
    for (const header of response.headers.getSetCookie()) {
      const [pair] = header.split(';');
      const separator = pair.indexOf('=');
      cookies.set(pair.slice(0, separator), pair.slice(separator + 1));
    }
    return cookies;
  }

  function cookieHeader(cookies: Map<string, string>): string {
    return [...cookies.entries()].map(([key, value]) => `${key}=${value}`).join('; ');
  }

  async function signup(
    email: string,
  ): Promise<{ auth: AuthResult; cookies: Map<string, string> }> {
    const { response, body } = await request<AuthResult>('/auth/signup', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password: credentials.password, displayName: 'Test User' }),
    });
    expect(response.status).toBe(201);
    return { auth: body.data, cookies: cookiesFrom(response) };
  }

  async function ensureTestRoles(): Promise<void> {
    const permissions = [
      'users:manage',
      'roles:manage',
      'permissions:read',
      'projects:create',
      'projects:read:any',
      'projects:update:any',
      'projects:delete:any',
      'projects:read:own',
      'projects:update:own',
      'projects:manage:team',
    ];
    const permissionRecords = new Map<string, string>();
    for (const name of permissions) {
      const item = await prisma.permission.upsert({
        where: { name },
        create: { name, description: name },
        update: {},
      });
      permissionRecords.set(name, item.id);
    }
    const grants: Record<string, string[]> = {
      ADMIN: permissions,
      MANAGER: [
        'projects:create',
        'projects:read:any',
        'projects:update:any',
        'projects:delete:any',
        'projects:manage:team',
      ],
      USER: ['projects:read:own', 'projects:update:own'],
    };
    for (const [name, rolePermissions] of Object.entries(grants)) {
      const role = await prisma.role.upsert({
        where: { name },
        create: { name, description: name },
        update: {},
      });
      for (const permission of rolePermissions) {
        const permissionId = permissionRecords.get(permission);
        if (!permissionId) throw new Error(`Missing test permission ${permission}`);
        await prisma.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: role.id, permissionId } },
          create: { roleId: role.id, permissionId },
          update: {},
        });
      }
    }
  }

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.PORT = '31012';
    process.env.DATABASE_URL ??=
      'postgresql://day12:day12_dev_only@localhost:55442/day12_redis?schema=public';
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-that-is-long-enough-123456';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-that-is-different-123456';
    process.env.JWT_ACCESS_TTL = '15m';
    process.env.JWT_REFRESH_TTL = '7d';
    process.env.CORS_ORIGINS = 'http://localhost:31012';
    process.env.REFRESH_COOKIE_SECURE = 'false';
    process.env.REFRESH_COOKIE_SAME_SITE = 'strict';

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApi(app);
    await app.init();
    await app.listen(0, '127.0.0.1');
    const address = app.getHttpServer().address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}/api/v1`;
    prisma = moduleRef.get(PrismaService);

    await prisma.project.deleteMany({
      where: { owner: { email: { startsWith: 'day10-e2e-' } } },
    });
    await prisma.user.deleteMany({ where: { email: { startsWith: 'day10-e2e-' } } });
    await ensureTestRoles();
    const adminRole = await prisma.role.findUniqueOrThrow({ where: { name: 'ADMIN' } });
    const admin = await prisma.user.upsert({
      where: { email: credentials.email },
      create: {
        email: credentials.email,
        passwordHash: await argon2.hash(credentials.password, { type: argon2.argon2id }),
      },
      update: {},
    });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: admin.id, roleId: adminRole.id } },
      create: { userId: admin.id, roleId: adminRole.id },
      update: {},
    });
  });

  afterAll(async () => {
    try {
      if (prisma) {
        await prisma.project.deleteMany({
          where: { owner: { email: { startsWith: 'day10-e2e-' } } },
        });
        await prisma.user.deleteMany({ where: { email: { startsWith: 'day10-e2e-' } } });
      }
    } finally {
      if (app) await app.close();
    }
  });

  it('rejects unauthenticated access, expired access tokens, and non-admin access', async () => {
    const unauthenticated = await request('/users/me');
    expect(unauthenticated.response.status).toBe(401);

    const user = await signup('day10-e2e-user@example.test');
    const unauthorized = await request('/admin/users', {
      headers: { authorization: `Bearer ${user.auth.accessToken}` },
    });
    expect(unauthorized.response.status).toBe(403);

    const jwt = app.get(JwtService);
    const expired = await jwt.signAsync(
      {
        sub: user.auth.user.id,
        sid: '00000000-0000-4000-8000-000000000001',
        roles: ['USER'],
        permissions: [],
      },
      { secret: process.env.JWT_ACCESS_SECRET, expiresIn: -1 },
    );
    const expiredResponse = await request('/users/me', {
      headers: { authorization: `Bearer ${expired}` },
    });
    expect(expiredResponse.response.status).toBe(401);
  });

  it('rejects duplicate signup and returns a generic login failure for a wrong password', async () => {
    const first = await signup('day10-e2e-duplicate@example.test');
    const duplicate = await request('/auth/signup', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        email: 'day10-e2e-duplicate@example.test',
        password: credentials.password,
      }),
    });
    expect(duplicate.response.status).toBe(409);

    const login = await request('/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        email: first.auth.user.email,
        password: 'Incorrect-Password-42!',
      }),
    });
    expect(login.response.status).toBe(401);
    expect(login.body).toMatchObject({
      success: false,
      error: { message: 'Invalid email or password.' },
    });
  });

  it('rotates a refresh token and revokes its entire session family when an old token is reused', async () => {
    const created = await signup('day10-e2e-rotation@example.test');
    const oldRefreshToken = created.cookies.get('refresh_token');
    const csrf = created.cookies.get('refresh_token_csrf');
    expect(oldRefreshToken).toBeDefined();
    expect(csrf).toBeDefined();

    const rotated = await request<AuthResult>('/auth/refresh', {
      method: 'POST',
      headers: {
        cookie: cookieHeader(created.cookies),
        'x-csrf-token': csrf!,
      },
    });
    expect(rotated.response.status).toBe(200);
    const rotatedCookies = cookiesFrom(rotated.response);
    expect(rotatedCookies.get('refresh_token')).not.toBe(oldRefreshToken);

    const replay = await request('/auth/refresh', {
      method: 'POST',
      headers: {
        cookie: cookieHeader(created.cookies),
        'x-csrf-token': csrf!,
      },
    });
    expect(replay.response.status).toBe(401);

    const accessAfterReplay = await request('/users/me', {
      headers: { authorization: `Bearer ${rotated.body.data.accessToken}` },
    });
    expect(accessAfterReplay.response.status).toBe(401);
  });

  it('rejects a refresh request with no valid token or CSRF proof', async () => {
    const missing = await request('/auth/refresh', { method: 'POST' });
    expect(missing.response.status).toBe(401);

    const session = await signup('day10-e2e-csrf@example.test');
    const invalidCsrf = await request('/auth/refresh', {
      method: 'POST',
      headers: {
        cookie: cookieHeader(session.cookies),
        'x-csrf-token': 'invalid',
      },
    });
    expect(invalidCsrf.response.status).toBe(401);

    const invalidToken = await request('/auth/refresh', {
      method: 'POST',
      headers: {
        cookie: `refresh_token=not-a-jwt; refresh_token_csrf=${session.cookies.get('refresh_token_csrf')}`,
        'x-csrf-token': session.cookies.get('refresh_token_csrf')!,
      },
    });
    expect(invalidToken.response.status).toBe(401);
  });

  it('supports logout and logout-all by revoking access and refresh sessions', async () => {
    const single = await signup('day10-e2e-logout@example.test');
    const csrf = single.cookies.get('refresh_token_csrf')!;
    const logout = await request('/auth/logout', {
      method: 'POST',
      headers: {
        cookie: cookieHeader(single.cookies),
        'x-csrf-token': csrf,
      },
    });
    expect(logout.response.status).toBe(200);
    const afterLogout = await request('/users/me', {
      headers: { authorization: `Bearer ${single.auth.accessToken}` },
    });
    expect(afterLogout.response.status).toBe(401);

    const all = await signup('day10-e2e-logout-all@example.test');
    const secondDevice = await request<AuthResult>('/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        email: 'day10-e2e-logout-all@example.test',
        password: credentials.password,
      }),
    });
    const allCsrf = all.cookies.get('refresh_token_csrf')!;
    const logoutAll = await request('/auth/logout-all', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${all.auth.accessToken}`,
        cookie: cookieHeader(all.cookies),
        'x-csrf-token': allCsrf,
      },
    });
    expect(logoutAll.response.status).toBe(200);
    const afterLogoutAll = await request('/users/me', {
      headers: { authorization: `Bearer ${all.auth.accessToken}` },
    });
    expect(afterLogoutAll.response.status).toBe(401);
    const afterLogoutAllSecondDevice = await request('/users/me', {
      headers: { authorization: `Bearer ${secondDevice.body.data.accessToken}` },
    });
    expect(afterLogoutAllSecondDevice.response.status).toBe(401);
  });

  it('revokes an individual session only for its owner', async () => {
    const signedIn = await signup('day10-e2e-session-revoke@example.test');
    const sessions = await request<Array<{ id: string }>>('/sessions', {
      headers: { authorization: `Bearer ${signedIn.auth.accessToken}` },
    });
    expect(sessions.response.status).toBe(200);
    const sessionId = sessions.body.data[0].id;
    const revoked = await request(`/sessions/${sessionId}`, {
      method: 'DELETE',
      headers: { authorization: `Bearer ${signedIn.auth.accessToken}` },
    });
    expect(revoked.response.status).toBe(200);
    const afterRevocation = await request('/users/me', {
      headers: { authorization: `Bearer ${signedIn.auth.accessToken}` },
    });
    expect(afterRevocation.response.status).toBe(401);
  });

  it('allows administrators, enforces manager permissions, and protects private project ownership', async () => {
    const adminLogin = await request<AuthResult>('/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(credentials),
    });
    expect(adminLogin.response.status).toBe(200);
    const adminUsers = await request('/admin/users', {
      headers: { authorization: `Bearer ${adminLogin.body.data.accessToken}` },
    });
    expect(adminUsers.response.status).toBe(200);
    const lastAdminRemoval = await request(`/admin/users/${adminLogin.body.data.user.id}/roles`, {
      method: 'PATCH',
      headers: {
        authorization: `Bearer ${adminLogin.body.data.accessToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ roles: ['USER'] }),
    });
    expect(lastAdminRemoval.response.status).toBe(409);

    const manager = await signup('day10-e2e-manager@example.test');
    const assignedRoles = await request(`/admin/users/${manager.auth.user.id}/roles`, {
      method: 'PATCH',
      headers: {
        authorization: `Bearer ${adminLogin.body.data.accessToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ roles: ['MANAGER'] }),
    });
    expect(assignedRoles.response.status).toBe(200);
    const revokedSignupToken = await request('/users/me', {
      headers: { authorization: `Bearer ${manager.auth.accessToken}` },
    });
    expect(revokedSignupToken.response.status).toBe(401);
    const managerLogin = await request<AuthResult>('/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        email: 'day10-e2e-manager@example.test',
        password: credentials.password,
      }),
    });
    const managerToken = managerLogin.body.data.accessToken;
    const managerCannotChangeRoles = await request(`/admin/users/${manager.auth.user.id}/roles`, {
      method: 'PATCH',
      headers: {
        authorization: `Bearer ${managerToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ roles: ['ADMIN'] }),
    });
    expect(managerCannotChangeRoles.response.status).toBe(403);
    const createdProject = await request<{ id: string }>('/projects', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${managerToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ name: 'Team private project' }),
    });
    expect(createdProject.response.status).toBe(201);
    expect(createdProject.body.data.id).toBeDefined();

    const member = await signup('day10-e2e-member@example.test');
    const otherOwnerRequest = await request(`/projects/${createdProject.body.data.id}`, {
      headers: { authorization: `Bearer ${member.auth.accessToken}` },
    });
    expect(otherOwnerRequest.response.status).toBe(403);

    const managerWrite = await request(`/projects/${createdProject.body.data.id}`, {
      method: 'PATCH',
      headers: {
        authorization: `Bearer ${managerToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ name: 'Managed project' }),
    });
    expect(managerWrite.response.status).toBe(200);

    const forbiddenProjectCreate = await request('/projects', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${member.auth.accessToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ name: 'Not allowed' }),
    });
    expect(forbiddenProjectCreate.response.status).toBe(403);
  });

  it('rejects role fields supplied during signup', async () => {
    const result = await request('/auth/signup', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        email: 'day10-e2e-role-injection@example.test',
        password: credentials.password,
        role: 'ADMIN',
      }),
    });
    expect(result.response.status).toBe(400);
  });

  it('rejects invalid UUIDs and unexpected DTO properties', async () => {
    const user = await signup('day10-e2e-validation@example.test');
    const invalidUuid = await request('/projects/not-a-uuid', {
      headers: { authorization: `Bearer ${user.auth.accessToken}` },
    });
    expect(invalidUuid.response.status).toBe(400);

    const unexpected = await request('/users/me', {
      method: 'PATCH',
      headers: {
        authorization: `Bearer ${user.auth.accessToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ displayName: 'Safe Name', ownerId: 'attempted-override' }),
    });
    expect(unexpected.response.status).toBe(400);
  });

  it('does not expose password or refresh-token secrets and rejects unauthorized CORS origins', async () => {
    const user = await signup('day10-e2e-output@example.test');
    const me = await request<Record<string, unknown>>('/users/me', {
      headers: { authorization: `Bearer ${user.auth.accessToken}` },
    });
    expect(JSON.stringify(me.body)).not.toContain('passwordHash');
    expect(JSON.stringify(me.body)).not.toContain('tokenHash');
    expect(JSON.stringify(me.body)).not.toContain('refreshToken');

    const cors = await request('/users/me', {
      headers: {
        origin: 'https://attacker.example',
        authorization: `Bearer ${user.auth.accessToken}`,
      },
    });
    expect(cors.response.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('applies login throttling after repeated failures', async () => {
    let status = 0;
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const response = await request('/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: 'day10-e2e-rate-limit@example.test',
          password: 'Wrong-Password-42!',
        }),
      });
      status = response.response.status;
    }
    expect(status).toBe(429);
  });
});
