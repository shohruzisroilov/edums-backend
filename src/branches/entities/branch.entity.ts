import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { EducationEntity } from '../../educations/entities/education.entity';

/** What every education starts with, so that a one-branch centre never has to think about it. */
export const DEFAULT_BRANCH_NAME = 'Asosiy filial';

/**
 * A location of an education. Groups, rooms and students belong to one; the
 * foreign keys from them are ON DELETE RESTRICT, so a branch in use cannot
 * be deleted — it can be deactivated instead.
 */
@Entity('branches')
@Unique(['education_id', 'name'])
export class BranchEntity {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ format: 'uuid' })
  @Column({ type: 'uuid' })
  education_id: string;

  @ManyToOne(() => EducationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'education_id' })
  education: EducationEntity;

  @ApiProperty({ example: 'Chilonzor filiali' })
  @Column({ type: 'varchar', length: 150 })
  name: string;

  @ApiProperty({ example: 'Chilonzor 9-kvartal, 12-uy', nullable: true })
  @Column({ type: 'varchar', length: 255, nullable: true })
  address: string | null;

  @ApiProperty({ example: '+998901112233', nullable: true })
  @Column({ type: 'varchar', length: 20, nullable: true })
  phone_number: string | null;

  @ApiProperty({ description: 'Nofaol filial yangi guruh va oquvchilar uchun tanlanmaydi' })
  @Column({ type: 'boolean', default: true })
  is_active: boolean;

  @ApiProperty()
  @CreateDateColumn()
  created_at: Date;

  @ApiProperty()
  @UpdateDateColumn()
  updated_at: Date;
}
