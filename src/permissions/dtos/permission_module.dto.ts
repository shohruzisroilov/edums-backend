import { ApiProperty } from '@nestjs/swagger';

export class PermissionModuleDto {
  @ApiProperty({ example: 'users' })
  module: string;

  @ApiProperty({ type: [String], example: ['users.view', 'users.create'] })
  permissions: string[];
}
