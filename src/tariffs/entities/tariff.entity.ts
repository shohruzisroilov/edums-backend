import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { EducationSubscriptionEntity } from '../../educations/entities/education_subscription.entity';

@Entity('tariffs')
export class TariffEntity {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: 'Standard' })
  @Column({ type: 'varchar', length: 100, unique: true })
  name: string;

  @ApiProperty({ example: 'Kichik o‘quv markazlari uchun', nullable: true })
  @Column({ type: 'text', nullable: true })
  description: string | null;

  // numeric maps to string in the pg driver; the transformer keeps the API
  // contract numeric instead of leaking that detail to clients.
  @ApiProperty({ example: 500000, description: 'So‘mda' })
  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    default: 0,
    transformer: {
      to: (value: number) => value,
      from: (value: string | null) => (value === null ? null : Number(value)),
    },
  })
  price: number;

  @ApiProperty({ example: 30 })
  @Column({ type: 'int', default: 30 })
  duration_days: number;

  @ApiProperty({ example: 500, nullable: true, description: 'null = cheksiz' })
  @Column({ type: 'int', nullable: true })
  max_students: number | null;

  @ApiProperty({ example: 50, nullable: true, description: 'null = cheksiz' })
  @Column({ type: 'int', nullable: true })
  max_teachers: number | null;

  @ApiProperty({ example: true })
  @Column({ type: 'boolean', default: true })
  is_active: boolean;

  // Subscriptions are bought per organisation, not per branch. Each one keeps
  // its own copy of these terms, so editing a tariff never changes history.
  @OneToMany(() => EducationSubscriptionEntity, (subscription) => subscription.tariff)
  subscriptions: EducationSubscriptionEntity[];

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
