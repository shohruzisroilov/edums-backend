import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

/**
 * Setting a new password, not revealing the old one: passwords are stored as
 * bcrypt hashes and are never selected on read, so there is nothing to show.
 */
export class ResetPasswordDto {
  @ApiProperty({ example: 'N3wStr0ngP@ss', minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password: string;
}
