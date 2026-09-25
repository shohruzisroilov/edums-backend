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
import { BranchEntity } from '../../branches/entities/branch.entity';

/**
 * A classroom of a branch. Groups are scheduled into rooms, and a room holds
 * one active group at a time — overlapping lessons are refused.
 */
@Entity('rooms')
@Unique(['branch_id', 'name'])
export class RoomEntity {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** Denormalised from the branch: every query is scoped by the tenant first. */
  @ApiProperty({ format: 'uuid' })
  @Column({ type: 'uuid' })
  education_id: string;

  @ApiProperty({ format: 'uuid' })
  @Column({ type: 'uuid' })
  branch_id: string;

  // RESTRICT: a branch with rooms is not deleted from under them.
  @ManyToOne(() => BranchEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'branch_id' })
  branch: BranchEntity;

  @ApiProperty({ example: '101-xona' })
  @Column({ type: 'varchar', length: 100 })
  name: string;

  @ApiProperty({ example: 12, nullable: true, description: 'Necha kishi sigadi' })
  @Column({ type: 'int', nullable: true })
  capacity: number | null;

  @ApiProperty({ description: 'Nofaol xona yangi guruh uchun tanlanmaydi' })
  @Column({ type: 'boolean', default: true })
  is_active: boolean;

  @ApiProperty()
  @CreateDateColumn()
  created_at: Date;

  @ApiProperty()
  @UpdateDateColumn()
  updated_at: Date;
}
