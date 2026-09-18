import { ApiProperty } from '@nestjs/swagger';
import {
  AfterInsert,
  AfterLoad,
  AfterUpdate,
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { TokenType } from '../../common/types/auth.types';
import { toPublicUrl } from '../config/upload_path.util';

@Entity('uploads')
export class UploadEntity {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({
    example: 'a1b2c3d4e5f6...ff.png',
    description: 'Diskdagi nom — sha256 hash + kengaytma',
  })
  @Column({ type: 'varchar', length: 100 })
  filename: string;

  @ApiProperty({
    example: 'logo.png',
    description: 'Foydalanuvchi yuborgan asl nom',
  })
  @Column({ type: 'varchar', length: 255 })
  original_name: string;

  @ApiProperty({
    example: '/a1/b2/a1b2c3d4e5f6...ff.png',
    description: 'Saqlangan path — uploads papkasi ichidan boshlanadi',
  })
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 255, unique: true })
  path: string;

  // Unique: it is the deduplication key. Two uploads with identical bytes
  // resolve to this same row instead of a second copy on disk.
  @ApiProperty({
    example: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    description: 'Fayl mazmunining sha256 hash i',
  })
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 64, unique: true })
  hash: string;

  @ApiProperty({ example: 'image/png' })
  @Column({ type: 'varchar', length: 150 })
  mime_type: string;

  @ApiProperty({ example: 20481, description: 'Bayt' })
  @Column({ type: 'bigint', transformer: { to: (v: number) => v, from: (v: string) => Number(v) } })
  size: number;

  // No foreign key: an uploader can be a super admin or a regular user, and
  // those live in different tables.
  @ApiProperty({ format: 'uuid', description: 'Faylni birinchi yuklagan foydalanuvchi' })
  @Column({ type: 'uuid' })
  uploaded_by_id: string;

  @ApiProperty({ example: 'super_admin', enum: ['super_admin', 'user'] })
  @Column({ type: 'varchar', length: 20 })
  uploaded_by_type: TokenType;

  @ApiProperty({ example: '/uploads/a1/b2/a1b2c3d4e5f6.png' })
  url: string;

  @ApiProperty()
  @CreateDateColumn()
  created_at: Date;

  @ApiProperty({ nullable: true })
  @DeleteDateColumn()
  deleted_at: Date | null;

  /**
   * `url` is derived, not stored: the public prefix can change with the
   * deployment, and a persisted copy would go stale. Recomputing it on every
   * load means the relation carries a usable URL wherever it is joined in.
   */
  @AfterLoad()
  @AfterInsert()
  @AfterUpdate()
  computeUrl(): void {
    this.url = toPublicUrl(this.path);
  }
}
