import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { Permissions } from '../common/decorators/permissions.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { AuthenticatedUser } from '../common/types/authenticated-user';
import { AddProjectMemberDto } from './dto/add-project-member.dto';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { ProjectsService } from './projects.service';

@ApiTags('projects')
@ApiBearerAuth()
@Controller({ path: 'projects', version: '1' })
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Post()
  @Permissions('projects:create')
  @ApiOperation({ summary: 'Create a project with the authenticated user as owner' })
  create(@Req() request: Request & { user: AuthenticatedUser }, @Body() dto: CreateProjectDto) {
    return this.projects.create(request.user, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List projects accessible to the authenticated user' })
  list(@Req() request: Request & { user: AuthenticatedUser }) {
    return this.projects.list(request.user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a project after checking membership or ownership' })
  getById(@Req() request: Request & { user: AuthenticatedUser }, @Param('id', ParseUUIDPipe) id: string) {
    return this.projects.getById(request.user, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a permitted project' })
  update(
    @Req() request: Request & { user: AuthenticatedUser },
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProjectDto,
  ) {
    return this.projects.update(request.user, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete an authorized project' })
  delete(@Req() request: Request & { user: AuthenticatedUser }, @Param('id', ParseUUIDPipe) id: string) {
    return this.projects.delete(request.user, id);
  }

  @Post(':id/members')
  @Permissions('projects:manage:team')
  @ApiOperation({ summary: 'Add a project member (owner/administrator with team permission)' })
  addMember(
    @Req() request: Request & { user: AuthenticatedUser },
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddProjectMemberDto,
  ) {
    return this.projects.addMember(request.user, id, dto.userId);
  }
}
