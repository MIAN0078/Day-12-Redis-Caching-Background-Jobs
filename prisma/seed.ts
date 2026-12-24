import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import * as argon2 from 'argon2';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL must be set before seeding.');
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});

const permissionDefinitions = [
  ['users:manage', 'Manage user accounts.'],
  ['roles:manage', 'View and manage role assignments.'],
  ['permissions:read', 'View the permission catalog.'],
  ['projects:create', 'Create projects.'],
  ['projects:read:any', 'Read projects allowed by resource membership.'],
  ['projects:update:any', 'Update projects allowed by resource membership.'],
  ['projects:delete:any', 'Delete projects allowed by resource membership.'],
  ['projects:read:own', 'Read owned or assigned projects.'],
  ['projects:update:own', 'Update projects owned by the user.'],
  ['projects:manage:team', 'Manage project membership.'],
] as const;

async function seed(): Promise<void> {
  const permissions = new Map<string, string>();
  for (const [name, description] of permissionDefinitions) {
    const permission = await prisma.permission.upsert({
      where: { name },
      create: { name, description },
      update: { description },
    });
    permissions.set(name, permission.id);
  }

  const roleDefinitions = [
    {
      name: 'ADMIN',
      description: 'System administrator.',
      grants: permissionDefinitions.map(([name]) => name),
    },
    {
      name: 'MANAGER',
      description: 'Manages permitted projects and assigned teams.',
      grants: [
        'projects:create',
        'projects:read:any',
        'projects:update:any',
        'projects:delete:any',
        'projects:manage:team',
      ],
    },
    {
      name: 'USER',
      description: 'Accesses personal or explicitly assigned resources.',
      grants: ['projects:read:own', 'projects:update:own'],
    },
  ];

  for (const definition of roleDefinitions) {
    const role = await prisma.role.upsert({
      where: { name: definition.name },
      create: { name: definition.name, description: definition.description },
      update: { description: definition.description },
    });
    for (const permissionName of definition.grants) {
      const permissionId = permissions.get(permissionName);
      if (!permissionId) throw new Error(`Unknown seed permission: ${permissionName}`);
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId } },
        create: { roleId: role.id, permissionId },
        update: {},
      });
    }
  }

  const adminEmail = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  if (Boolean(adminEmail) !== Boolean(adminPassword)) {
    throw new Error(
      'Set both BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD to bootstrap an admin.',
    );
  }
  if (adminEmail && adminPassword) {
    if (adminPassword.length < 16) {
      throw new Error('Bootstrap administrator password must contain at least 16 characters.');
    }
    const adminRole = await prisma.role.findUniqueOrThrow({ where: { name: 'ADMIN' } });
    const user = await prisma.user.upsert({
      where: { email: adminEmail },
      create: {
        email: adminEmail,
        passwordHash: await argon2.hash(adminPassword, { type: argon2.argon2id }),
      },
      update: {},
    });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId: adminRole.id } },
      create: { userId: user.id, roleId: adminRole.id },
      update: {},
    });
    console.info(`Bootstrap administrator role ensured for ${adminEmail}.`);
  }
}

seed()
  .catch((error: unknown) => {
    console.error('Database seed failed.', error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
