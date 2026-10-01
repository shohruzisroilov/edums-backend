import { ApiHideProperty, ApiProperty } from '@nestjs/swagger';
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('super_admins')
export class SuperAdminEntity {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: '+998901234567' })
  @Column({ type: 'varchar', length: 20, unique: true })
  phone_number: string;

  @ApiHideProperty()
  @Column({ type: 'varchar', length: 255 })
  password: string;

  @ApiProperty({ example: true })
  @Column({ type: 'boolean', default: true })
  is_active: boolean;

  /** Tokens issued before this moment are refused (see issuedBeforePasswordChange). */
  @ApiHideProperty()
  @Column({ type: 'timestamptz', nullable: true })
  password_changed_at: Date | null;

  @ApiProperty()
  @CreateDateColumn()
  created_at: Date;

  @ApiProperty()
  @UpdateDateColumn()
  updated_at: Date;
}
