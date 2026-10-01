import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/** numeric comes back from pg as a string; the API speaks numbers. */
export const numericTransformer = {
  to: (value: number | null) => value,
  from: (value: string | null) => (value === null ? null : Number(value)),
};

/**
 * A paid plan, managed by the super admin. Subscriptions and payment requests
 * copy the name, price and limits at the moment they are made, so editing or
 * deleting a tariff never rewrites what someone has already paid for.
 */
@Entity('tariffs')
export class TariffEntity {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: 'Standart' })
  @Column({ type: 'varchar', length: 100, unique: true })
  name: string;

  @ApiProperty({ example: 'Kichik markazlar uchun', nullable: true })
  @Column({ type: 'text', nullable: true })
  description: string | null;

  @ApiProperty({ example: 300000, description: "So'm" })
  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: numericTransformer })
  price: number;

  @ApiProperty({ example: 30, description: 'Bir marta sotib olinganda necha kun amal qiladi' })
  @Column({ type: 'int' })
  duration_days: number;

  @ApiProperty({ example: 100, nullable: true, description: 'null — cheksiz' })
  @Column({ name: 'max_students', type: 'int', nullable: true })
  max_students: number | null;

  @ApiProperty({
    example: 15,
    nullable: true,
    description: 'Yillik sotib olinganda chegirma (%); null — yillik sotilmaydi',
  })
  @Column({ type: 'int', nullable: true })
  yearly_discount_percent: number | null;

  /** Filled in by TariffsService from the price and the discount, not stored. */
  @ApiProperty({
    example: 1938000,
    nullable: true,
    required: false,
    description:
      "Bir yil (365 kun) narxi, so'm — 12 oy narxidan chegirma bilan; null — yillik yo'q",
  })
  yearly_price?: number | null;

  @ApiProperty({ description: 'Nofaol tarif landing va tanlash sahifasida korinmaydi' })
  @Column({ type: 'boolean', default: true })
  is_active: boolean;

  @ApiProperty({ example: 1, description: 'Kichigi birinchi korsatiladi' })
  @Column({ type: 'int', default: 0 })
  sort_order: number;

  @ApiProperty()
  @CreateDateColumn()
  created_at: Date;

  @ApiProperty()
  @UpdateDateColumn()
  updated_at: Date;
}
