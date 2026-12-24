import { ApiProperty } from '@nestjs/swagger';
import { ArrayNotEmpty, ArrayUnique, IsArray, IsIn } from 'class-validator';

export class AssignRolesDto {
  @ApiProperty({ enum: ['ADMIN', 'MANAGER', 'USER'], isArray: true, example: ['MANAGER'] })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsIn(['ADMIN', 'MANAGER', 'USER'], { each: true })
  roles!: string[];
}
