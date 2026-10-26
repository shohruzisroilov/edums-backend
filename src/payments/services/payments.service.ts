import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import { PaginatedResult, paginated, resolveOrder } from '../../common/dtos/pagination.dto';
import { ActorAccess } from '../../common/types/auth.types';
import { businessDate } from '../../common/utils/dates';
import { GroupsService } from '../../groups/services/groups.service';
import { EnrollmentEntity } from '../../students/entities/enrollment.entity';
import { StudentsService } from '../../students/services/students.service';
import { EnrollmentsService } from '../../students/services/enrollments.service';
import {
  CreateStudentPaymentDto,
  ListStudentPaymentsDto,
  StudentPaymentResponseDto,
} from '../dtos/payment.dto';
import { PaymentMethod, StudentPaymentEntity } from '../entities/student_payment.entity';

@Injectable()
export class PaymentsService {
  constructor(
    @InjectRepository(StudentPaymentEntity)
    private readonly payment_repository: Repository<StudentPaymentEntity>,
    private readonly students_service: StudentsService,
    private readonly groups_service: GroupsService,
    private readonly enrollments_service: EnrollmentsService,
  ) {}

  /** Newest first; `sum` is over every match, not only this page. */
  async findAll(
    query: ListStudentPaymentsDto,
    education_id: string,
  ): Promise<PaginatedResult<StudentPaymentResponseDto> & { sum: number }> {
    const qb = this.payment_repository
      .createQueryBuilder('payment')
      .innerJoinAndSelect('payment.student', 'student')
      .innerJoinAndSelect('payment.group', 'grp')
      .leftJoinAndSelect('payment.received_by', 'received_by')
      .where('payment.education_id = :education_id', { education_id });

    if (query.search) {
      qb.andWhere(
        new Brackets((w) =>
          w
            .where("student.first_name || ' ' || student.last_name ILIKE :search")
            .orWhere("student.last_name || ' ' || student.first_name ILIKE :search"),
        ),
        { search: `%${query.search}%` },
      );
    }
    if (query.student_id) {
      qb.andWhere('payment.student_id = :student_id', { student_id: query.student_id });
    }
    if (query.group_id) qb.andWhere('payment.group_id = :group_id', { group_id: query.group_id });
    if (query.branch_id) {
      qb.andWhere('student.branch_id = :branch_id', { branch_id: query.branch_id });
    }
    if (query.method) qb.andWhere('payment.method = :method', { method: query.method });
    if (query.from) qb.andWhere('payment.paid_at >= :from', { from: query.from });
    if (query.to) qb.andWhere('payment.paid_at <= :to', { to: query.to });

    const sum_row = await qb
      .clone()
      .select('COALESCE(SUM(payment.amount), 0)', 'sum')
      .getRawOne<{ sum: string }>();

    const order = resolveOrder(query, 'DESC');
    switch (query.sort_by) {
      case 'amount':
        qb.orderBy('payment.amount', order).addOrderBy('payment.paid_at', 'DESC');
        break;
      case 'created_at':
        qb.orderBy('payment.created_at', order);
        break;
      case 'paid_at':
      case 'date':
      default:
        qb.orderBy('payment.paid_at', order).addOrderBy('payment.created_at', order);
        break;
    }

    const [payments, count] = await qb
      .take(query.limit)
      .skip(query.offset)
      .getManyAndCount();

    return { ...paginated(payments.map(toResponse), count, query), sum: Number(sum_row.sum) };
  }

  /**
   * Takes a payment for a group. If the student is not yet enrolled in the group,
   * automatically enrolls them starting from the payment date.
   */
  async create(
    dto: CreateStudentPaymentDto,
    access: ActorAccess,
  ): Promise<StudentPaymentResponseDto> {
    await this.students_service.findEntity(dto.student_id, {
      education_id: access.education_id,
      is_owner: true,
    } as ActorAccess);
    await this.groups_service.findEntity(dto.group_id, {
      education_id: access.education_id,
      is_owner: true,
    } as ActorAccess);

    const paid_at = dto.paid_at ?? businessDate();

    // One transaction: a payment that fails to save leaves no enrolment
    // behind, which would otherwise start billing the student.
    const saved_id = await this.payment_repository.manager.transaction(async (manager) => {
      const enrolled = await manager.exists(EnrollmentEntity, {
        where: { student_id: dto.student_id, group_id: dto.group_id },
      });
      if (!enrolled) {
        await this.enrollments_service.enroll(
          dto.group_id,
          { student_id: dto.student_id, joined_at: paid_at },
          { education_id: access.education_id, is_owner: true } as ActorAccess,
          manager,
        );
      }

      const saved = await manager.save(
        manager.create(StudentPaymentEntity, {
          education_id: access.education_id,
          student_id: dto.student_id,
          group_id: dto.group_id,
          amount: dto.amount,
          method: dto.method ?? PaymentMethod.CASH,
          paid_at,
          note: dto.note ?? null,
          received_by_id: access.user_id,
        }),
      );

      return saved.id;
    });

    return this.findOne(saved_id, access.education_id);
  }

  async findOne(id: string, education_id: string): Promise<StudentPaymentResponseDto> {
    return toResponse(await this.findEntity(id, education_id));
  }

  async remove(id: string, education_id: string): Promise<StudentPaymentEntity> {
    const payment = await this.findEntity(id, education_id);
    await this.payment_repository.softDelete({ id: payment.id });

    return payment;
  }

  private async findEntity(id: string, education_id: string): Promise<StudentPaymentEntity> {
    const payment = await this.payment_repository.findOne({
      where: { id, education_id },
      relations: { student: true, group: true, received_by: true },
    });

    if (!payment) {
      throw new NotFoundException(`Payment with id ${id} not found`);
    }

    return payment;
  }
}

function toResponse(payment: StudentPaymentEntity): StudentPaymentResponseDto {
  return {
    id: payment.id,
    student: {
      id: payment.student.id,
      first_name: payment.student.first_name,
      last_name: payment.student.last_name,
    },
    group: { id: payment.group.id, name: payment.group.name },
    amount: payment.amount,
    method: payment.method,
    paid_at: payment.paid_at,
    note: payment.note,
    received_by: payment.received_by
      ? {
          id: payment.received_by.id,
          first_name: payment.received_by.first_name,
          last_name: payment.received_by.last_name,
        }
      : null,
    created_at: payment.created_at,
  };
}
