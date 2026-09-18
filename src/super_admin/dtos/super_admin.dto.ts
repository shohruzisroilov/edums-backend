import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { UserRole } from '../../common/enums/user_role.enum';

/**
 * DTOs must be classes, not interfaces: interfaces are erased at compile time,
 * so ValidationPipe would have no metadata to validate against and Swagger
 * would have no schema to render.
 */
export class SuperAdminLoginDto {
  @ApiProperty({ example: '+998901234567' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  phone_number: string;

  @ApiProperty({ example: 'SuperAdmin@123' })
  @IsString()
  @IsNotEmpty()
  password: string;
}

export class SuperAdminSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: '+998901234567' })
  phone_number: string;
}

export class SuperAdminLoginResponse {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  token: string;

  @ApiProperty({ type: SuperAdminSummaryDto })
  super_admin: SuperAdminSummaryDto;
}

export class VerifyTokenResponseDto {
  @ApiProperty({ example: true })
  valid: boolean;

  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: '+998901234567' })
  phone_number: string;
}

export interface SuperAdminTokenPayload {
  id: string;
  phone_number: string;
  type: 'super_admin';
  role?: UserRole;
}
