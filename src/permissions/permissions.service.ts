import { Injectable } from '@nestjs/common';
import { PermissionsRepository } from './permissions.repository';

@Injectable()
export class PermissionsService {
  constructor(private readonly permissions: PermissionsRepository) {}

  list() {
    return this.permissions.list();
  }
}
