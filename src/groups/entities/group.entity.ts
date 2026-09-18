import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { CourseEntity } from '../../courses/entities/course.entity';
import { EducationCenterEntity } from '../../education_centers/entities/education_center.entity';
import { StudentEntity } from '../../students/entities/student.entity';
import { UserEntity } from '../../users/entities/user.entity';

/** Stored as short codes so the value is readable straight out of the row. */
export enum Weekday {
  MONDAY = 'mon',
  TUESDAY = 'tue',
  WEDNESDAY = 'wed',
  THURSDAY = 'thu',
  FRIDAY = 'fri',
  SATURDAY = 'sat',
  SUNDAY = 'sun',
}

/** Keeps the stored HH:MM:SS and the HH:MM of the API contract in step. */
const TIME_TRANSFORMER = {
  to: (value: string) => value,
  from: (value: string | null) => (value === null ? null : value.slice(0, 5)),
};

export enum GroupStatus {
  ACTIVE = 'active',
  FINISHED = 'finished',
  ARCHIVED = 'archived',
}

/**
 * A course being taught at one branch, on set days at a set time. This is
 * what a student actually joins — the course says what is taught, the group
 * says where, when and by whom.
 */
@Entity('groups')
@Index(['education_center_id', 'name'], { unique: true })
export class GroupEntity {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // The tenant column: a group belongs to exactly one branch, and every
  // student in it is therefore a student of that branch.
  @ApiProperty({ format: 'uuid' })
  @Column({ type: 'uuid' })
  education_center_id: string;

  @ApiProperty({ type: () => EducationCenterEntity })
  @ManyToOne(() => EducationCenterEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'education_center_id' })
  education_center: EducationCenterEntity;

  @ApiProperty({ format: 'uuid' })
  @Column({ type: 'uuid' })
  course_id: string;

  // RESTRICT, not CASCADE: a course is soft-deleted anyway, and a hard delete
  // must never take the groups and their students with it.
  @ApiProperty({ type: () => CourseEntity })
  @ManyToOne(() => CourseEntity, (course) => course.groups, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'course_id' })
  course: CourseEntity;

  @ApiProperty({ format: 'uuid', nullable: true, description: 'role = teacher bolgan xodim' })
  @Column({ type: 'uuid', nullable: true })
  teacher_id: string | null;

  // SET NULL: losing the teacher must leave the group and its students alone.
  @ApiProperty({ type: () => UserEntity, nullable: true })
  @ManyToOne(() => UserEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'teacher_id' })
  teacher: UserEntity | null;

  @ApiProperty({ example: 'IELTS-7 kechki' })
  @Column({ type: 'varchar', length: 150 })
  name: string;

  @ApiProperty({
    enum: Weekday,
    isArray: true,
    example: [Weekday.MONDAY, Weekday.WEDNESDAY, Weekday.FRIDAY],
    description: 'Haftaning qaysi kunlari dars bo‘ladi',
  })
  @Column({ type: 'enum', enum: Weekday, array: true })
  weekdays: Weekday[];

  // Postgres hands `time` back as HH:MM:SS. The seconds are always zero here
  // and only make the response disagree with the HH:MM the client sent, so
  // they are trimmed on the way out.
  @ApiProperty({ example: '14:00', description: 'Dars boshlanish vaqti' })
  @Column({ type: 'time', transformer: TIME_TRANSFORMER })
  start_time: string;

  @ApiProperty({ example: '16:00', description: 'Dars tugash vaqti' })
  @Column({ type: 'time', transformer: TIME_TRANSFORMER })
  end_time: string;

  @ApiProperty({ example: 'Room 101', nullable: true })
  @Column({ type: 'varchar', length: 50, nullable: true })
  room: string | null;

  @ApiProperty({ enum: GroupStatus, example: GroupStatus.ACTIVE })
  @Column({ type: 'enum', enum: GroupStatus, default: GroupStatus.ACTIVE })
  status: GroupStatus;

  @OneToMany(() => StudentEntity, (student) => student.group)
  students: StudentEntity[];

  @ApiProperty()
  @CreateDateColumn()
  created_at: Date;

  @ApiProperty()
  @UpdateDateColumn()
  updated_at: Date;

  @ApiProperty({ nullable: true })
  @DeleteDateColumn()
  deleted_at: Date | null;
}
