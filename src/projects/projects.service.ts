import { ForbiddenException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { AuthenticatedUser } from '../common/types/authenticated-user';
import { CacheService } from '../cache/cache.service';
import { ProjectsRepository } from './projects.repository';

type ProjectRecord = Awaited<ReturnType<ProjectsRepository['findById']>>;

@Injectable()
export class ProjectsService {
  constructor(
    private readonly projects: ProjectsRepository,
    @Optional() private readonly cache?: CacheService,
  ) {}

  async create(user: AuthenticatedUser, input: { name: string; description?: string }) {
    this.requirePermission(user, 'projects:create');
    const project = this.toPublicProject(await this.projects.create(user.id, input));
    await this.cache?.invalidatePrefix('day12:projects:list:');
    return project;
  }

  async list(user: AuthenticatedUser) {
    if (
      !user.permissions.includes('projects:read:any') &&
      !user.permissions.includes('projects:read:own')
    ) {
      throw new ForbiddenException('You do not have permission to view projects.');
    }
    const scope = this.cache?.projectListScope(user) ?? (user.roles.includes('ADMIN') ? 'admin' : `user:${user.id}`);
    const key = this.cache?.projectListKey(scope) ?? `day12:projects:list:${scope}`;
    const cached = await this.cache?.get<ReturnType<ProjectsService['toPublicProject']>[]>(key);
    if (cached) return cached;
    const projects = user.roles.includes('ADMIN')
      ? await this.projects.listAll()
      : await this.projects.list(user.id);
    const publicProjects = projects.map((project) => this.toPublicProject(project));
    await this.cache?.set(key, publicProjects);
    return publicProjects;
  }

  async getById(user: AuthenticatedUser, id: string) {
    const project = await this.getProject(id);
    this.requireReadAccess(user, project);
    return this.toPublicProject(project);
  }

  async update(
    user: AuthenticatedUser,
    id: string,
    changes: { name?: string; description?: string | null },
  ) {
    const project = await this.getProject(id);
    this.requireWriteAccess(user, project);
    const updated = this.toPublicProject(await this.projects.update(id, changes));
    await this.cache?.invalidatePrefix('day12:projects:list:');
    return updated;
  }

  async delete(user: AuthenticatedUser, id: string) {
    const project = await this.getProject(id);
    if (
      !user.roles.includes('ADMIN') &&
      (!user.permissions.includes('projects:delete:any') ||
        (!this.owns(project, user.id) && !this.isMember(project, user.id)))
    ) {
      throw new ForbiddenException('You cannot delete this project.');
    }
    const deleted = await this.projects.delete(id);
    await this.cache?.invalidatePrefix('day12:projects:list:');
    return { deleted: true, id: deleted.id };
  }

  async addMember(user: AuthenticatedUser, id: string, memberId: string) {
    const project = await this.getProject(id);
    if (
      !user.permissions.includes('projects:manage:team') ||
      (!user.roles.includes('ADMIN') && !this.owns(project, user.id))
    ) {
      throw new ForbiddenException('You cannot manage members for this project.');
    }
    if (!(await this.projects.userExists(memberId))) throw new NotFoundException('User not found.');
    await this.projects.addMember(id, memberId);
    await this.cache?.invalidatePrefix('day12:projects:list:');
    return this.getById(user, id);
  }

  private async getProject(id: string) {
    const project = await this.projects.findById(id);
    if (!project) throw new NotFoundException('Project not found.');
    return project;
  }

  private requireReadAccess(user: AuthenticatedUser, project: NonNullable<ProjectRecord>): void {
    const hasReadPermission =
      user.permissions.includes('projects:read:any') ||
      user.permissions.includes('projects:read:own');
    if (
      !hasReadPermission ||
      (!user.roles.includes('ADMIN') &&
        !this.owns(project, user.id) &&
        !this.isMember(project, user.id))
    ) {
      throw new ForbiddenException('You cannot access this project.');
    }
  }

  private requireWriteAccess(user: AuthenticatedUser, project: NonNullable<ProjectRecord>): void {
    const isAdmin = user.roles.includes('ADMIN');
    const isManager = user.roles.includes('MANAGER');
    const permitted =
      (isAdmin && user.permissions.includes('projects:update:any')) ||
      (isManager &&
        user.permissions.includes('projects:update:any') &&
        (this.owns(project, user.id) || this.isMember(project, user.id))) ||
      (user.roles.includes('USER') &&
        user.permissions.includes('projects:update:own') &&
        this.owns(project, user.id));
    if (!permitted) throw new ForbiddenException('You cannot update this project.');
  }

  private requirePermission(user: AuthenticatedUser, permission: string): void {
    if (!user.permissions.includes(permission)) {
      throw new ForbiddenException('You do not have permission to perform this action.');
    }
  }

  private owns(project: NonNullable<ProjectRecord>, userId: string): boolean {
    return project.ownerId === userId;
  }

  private isMember(project: NonNullable<ProjectRecord>, userId: string): boolean {
    return project.members.some(({ user }) => user.id === userId);
  }

  private toPublicProject(project: NonNullable<ProjectRecord>) {
    return {
      id: project.id,
      name: project.name,
      description: project.description,
      ownerId: project.ownerId,
      members: project.members.map(({ user }) => user),
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
    };
  }
}
