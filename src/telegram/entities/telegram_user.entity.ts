import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('telegram_users')
export class TelegramUserEntity {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: '+998901234567' })
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 20 })
  phone_number: string;

  @ApiProperty({ example: '123456789' })
  @Index()
  @Column({ type: 'varchar', length: 50 })
  chat_id: string;

  @ApiProperty({ example: 'Ali', nullable: true })
  @Column({ type: 'varchar', length: 100, nullable: true })
  first_name: string | null;

  @ApiProperty({ example: 'Valiyev', nullable: true })
  @Column({ type: 'varchar', length: 100, nullable: true })
  last_name: string | null;

  @ApiProperty({ example: 'alivaliyev', nullable: true })
  @Column({ type: 'varchar', length: 100, nullable: true })
  username: string | null;

  @ApiProperty({ default: true })
  @Column({ type: 'boolean', default: true })
  is_active: boolean;

  @ApiProperty()
  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @ApiProperty()
  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}
