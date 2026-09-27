import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { BranchEntity } from '../../branches/entities/branch.entity';
import { EducationEntity } from '../../educations/entities/education.entity';

export enum StudentStatus {
  ACTIVE = 'active',
  ARCHIVED = 'archived',
}

/**
 * A learner of the education. Not an account: students do not log in. At
 * least one phone — theirs or a parent's — is required, since that is how
 * the centre reaches them.
 *
 * Archived rather than deleted once they have history: enrolments, payments
 * and attendance point here with ON DELETE RESTRICT.
 */
@Entity('students')
@Index(['education_id', 'status'])
export class StudentEntity {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ format: 'uuid' })
  @Column({ type: 'uuid' })
  education_id: string;

  @ManyToOne(() => EducationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'education_id' })
  education: EducationEntity;

  @ApiProperty({ format: 'uuid' })
  @Column({ type: 'uuid' })
  branch_id: string;

  @ManyToOne(() => BranchEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'branch_id' })
  branch: BranchEntity;

  @ApiProperty({ example: 'Aziz' })
  @Column({ type: 'varchar', length: 100 })
  first_name: string;

  @ApiProperty({ example: 'Karimov' })
  @Column({ type: 'varchar', length: 100 })
  last_name: string;

  @ApiProperty({ example: '+998901112233', nullable: true })
  @Column({ type: 'varchar', length: 20, nullable: true })
  phone_number: string | null;

  @ApiProperty({ example: 'Karimova Dilnoza', nullable: true })
  @Column({ type: 'varchar', length: 150, nullable: true })
  parent_name: string | null;

  @ApiProperty({ example: '+998901112244', nullable: true })
  @Column({ type: 'varchar', length: 20, nullable: true })
  parent_phone: string | null;

  @ApiProperty({ example: '2012-05-17', nullable: true })
  @Column({ type: 'date', nullable: true })
  birth_date: string | null;

  @ApiProperty({ nullable: true })
  @Column({ type: 'text', nullable: true })
  note: string | null;

  @ApiProperty({ enum: StudentStatus })
  @Column({ type: 'enum', enum: StudentStatus, enumName: 'students_status_enum', default: StudentStatus.ACTIVE })
  status: StudentStatus;

  @ApiProperty()
  @CreateDateColumn()
  created_at: Date;

  @ApiProperty()
  @UpdateDateColumn()
  updated_at: Date;
}
