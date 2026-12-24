import { ForbiddenException } from '@nestjs/common';
import { AuthenticatedUser } from '../common/types/authenticated-user';
import { ProjectsRepository } from './projects.repository';
import { ProjectsService } from './projects.service';

describe('ProjectsService resource authorization', () => {
  const ownerId = 'owner-id';
  const project = {
    id: 'project-id',
    name: 'Private project',
    description: null,
    ownerId,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    members: [{ user: { id: ownerId, displayName: 'Owner' } }],
  };
  const repository = {
    findById: jest.fn().mockResolvedValue(project),
    update: jest.fn().mockResolvedValue(project),
    delete: jest.fn().mockResolvedValue({ id: project.id }),
    list: jest.fn().mockResolvedValue([project]),
    listAll: jest.fn().mockResolvedValue([project]),
  } as unknown as ProjectsRepository;
  const service = new ProjectsService(repository);

  it('allows an owner to view their private project', async () => {
    const user: AuthenticatedUser = {
      id: ownerId,
      sessionId: 'session',
      roles: ['USER'],
      permissions: ['projects:read:own'],
    };
    await expect(service.getById(user, project.id)).resolves.toMatchObject({ id: project.id });
  });

  it('denies a USER access to another owner’s private project', async () => {
    const user: AuthenticatedUser = {
      id: 'different-user',
      sessionId: 'session',
      roles: ['USER'],
      permissions: ['projects:read:own'],
    };
    await expect(service.getById(user, project.id)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows a manager with assigned membership and project permissions', async () => {
    const assigned = {
      ...project,
      members: [...project.members, { user: { id: 'manager-id', displayName: null } }],
    };
    (repository.findById as jest.Mock).mockResolvedValueOnce(assigned);
    const manager: AuthenticatedUser = {
      id: 'manager-id',
      sessionId: 'session',
      roles: ['MANAGER'],
      permissions: ['projects:read:any', 'projects:update:any'],
    };
    await expect(service.update(manager, project.id, { name: 'Updated' })).resolves.toMatchObject({
      id: project.id,
    });
  });
});
