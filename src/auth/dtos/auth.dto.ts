import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { UserRole } from '../../common/enums/user_role.enum';

export class LoginDto {
  @ApiProperty({ example: '+998901234568', description: 'Login identifikatori' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  phone_number: string;

  @ApiProperty({ example: 'Str0ngP@ssw0rd' })
  @IsString()
  @IsNotEmpty()
  password: string;
}

export class AuthUserDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Ali' })
  first_name: string;

  @ApiProperty({ example: 'Valiyev' })
  last_name: string;

  @ApiProperty({ example: '+998901234568' })
  phone_number: string;

  @ApiProperty({ enum: UserRole, example: UserRole.ADMINISTRATOR })
  role: UserRole;

  @ApiProperty({ format: 'uuid', nullable: true, description: 'Talim tashkiloti' })
  education_id: string | null;

  @ApiProperty({
    type: [String],
    format: 'uuid',
    description: 'Xodim masul filiallar; owner uchun bosh — u barcha filiallarni qamraydi',
  })
  education_center_ids: string[];

  @ApiProperty({ format: 'uuid', nullable: true })
  avatar_id: string | null;

  @ApiProperty({ example: '/uploads/a1/b2/a1b2c3d4e5f6.png', nullable: true })
  avatar_url: string | null;
}

export class LoginResponseDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  token: string;

  @ApiProperty({ type: AuthUserDto })
  user: AuthUserDto;
}
