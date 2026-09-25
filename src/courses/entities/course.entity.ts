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
import { numericTransformer } from '../../tariffs/entities/tariff.entity';

/**
 * What an education teaches — "English, Beginner", "IELTS". Groups are
 * opened for a course and take its price as their default; a group's own
 * price is what students are charged, so editing the course later changes
 * nothing for groups already running.
 */
@Entity('courses')
@Unique(['education_id', 'name'])
export class CourseEntity {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ format: 'uuid' })
  @Column({ type: 'uuid' })
  education_id: string;

  @ManyToOne(() => EducationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'education_id' })
  education: EducationEntity;

  @ApiProperty({ example: 'Ingliz tili — Beginner' })
  @Column({ type: 'varchar', length: 150 })
  name: string;

  @ApiProperty({ nullable: true })
  @Column({ type: 'text', nullable: true })
  description: string | null;

  @ApiProperty({ example: 400000, description: "Oylik narx (so'm) — yangi guruh uchun standart" })
  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: numericTransformer })
  price: number;

  @ApiProperty({ example: 3, nullable: true, description: 'Necha oy davom etadi' })
  @Column({ type: 'int', nullable: true })
  duration_months: number | null;

  @ApiProperty({ description: 'Nofaol kurs uchun yangi guruh ochilmaydi' })
  @Column({ type: 'boolean', default: true })
  is_active: boolean;

  @ApiProperty()
  @CreateDateColumn()
  created_at: Date;

  @ApiProperty()
  @UpdateDateColumn()
  updated_at: Date;
}
