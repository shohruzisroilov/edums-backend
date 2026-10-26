import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, IsNull, QueryFailedError, Repository } from 'typeorm';
import { businessDate } from '../../common/utils/dates';
import { ActorAccess } from '../../common/types/auth.types';
import { GroupStatus } from '../../groups/entities/group.entity';
import { GroupsService } from '../../groups/services/groups.service';
import {
  EnrollStudentDto,
  EnrollmentResponseDto,
  UpdateEnrollmentDto,
} from '../dtos/enrollment.dto';
import { EnrollmentEntity } from '../entities/enrollment.entity';
import { StudentsService } from './students.service';

@Injectable()
export class EnrollmentsService {
  constructor(
    @InjectRepository(EnrollmentEntity)
    private readonly enrollment_repository: Repository<EnrollmentEntity>,
    private readonly groups_service: GroupsService,
    private readonly students_service: StudentsService,
  ) {}

  /** Who is in the group now — or ever, with `include_left`. */
  async findForGroup(
    group_id: string,
    access: ActorAccess,
    include_left = false,
  ): Promise<EnrollmentResponseDto[]> {
    await this.groups_service.findEntity(group_id, access, ['groups.view', 'students.view']);

    const enrollments = await this.enrollment_repository.find({
      where: include_left ? { group_id } : { group_id, left_at: IsNull() },
      relations: { group: true, student: true },
      order: { student: { last_name: 'ASC', first_name: 'ASC' }, joined_at: 'DESC' },
    });

    return enrollments.map(toResponse);
  }

  /** Every stay of a student, newest first. */
  async findForStudent(student_id: string, access: ActorAccess): Promise<EnrollmentResponseDto[]> {
    await this.students_service.findEntity(student_id, access);

    const enrollments = await this.enrollment_repository.find({
      where: { student_id, education_id: access.education_id },
      relations: { group: true, student: true },
      order: { joined_at: 'DESC' },
    });

    return enrollments.map(toResponse);
  }

  /**
   * Puts a student into an active group. `manager` lets a lead's conversion
   * do it in the same transaction that creates the student.
   */
  async enroll(
    group_id: string,
    dto: EnrollStudentDto,
    access: ActorAccess,
    manager?: EntityManager,
  ): Promise<EnrollmentResponseDto> {
    // Enrolling goes by students.update, whoever teaches the group.
    const group = await this.groups_service.findEntity(group_id, access, ['students.update']);

    if (group.status !== GroupStatus.ACTIVE) {
      throw new BadRequestException('Guruh tugagan — unga oquvchi qoshib bolmaydi');
    }

    const student = await this.students_service.findUsable(
      dto.student_id,
      access.education_id,
      manager,
    );
    const repository = manager?.getRepository(EnrollmentEntity) ?? this.enrollment_repository;

    const open = await repository.exists({
      where: { group_id, student_id: student.id, left_at: IsNull() },
    });
    if (open) {
      throw new ConflictException('Oquvchi bu guruhda allaqachon oqiydi');
    }

    let saved: EnrollmentEntity;
    try {
      saved = await repository.save(
        repository.create({
          education_id: access.education_id,
          group_id,
          student_id: student.id,
          joined_at: dto.joined_at ?? businessDate(),
          left_at: null,
          monthly_price: dto.monthly_price ?? group.price,
          first_month_price: dto.first_month_price ?? null,
        }),
      );
    } catch (error) {
      // The partial unique index: a second request raced this one.
      if (error instanceof QueryFailedError && (error as { code?: string }).code === '23505') {
        throw new ConflictException('Oquvchi bu guruhda allaqachon oqiydi');
      }
      throw error;
    }

    return toResponse(
      await repository.findOneOrFail({
        where: { id: saved.id },
        relations: { group: true, student: true },
      }),
    );
  }

  /**
   * Changes a stay: its start, its fee, or its end. An ended stay is not
   * reopened — rejoining is a new enrolment, so the gap is never billed.
   */
  async update(
    id: string,
    dto: UpdateEnrollmentDto,
    access: ActorAccess,
  ): Promise<EnrollmentResponseDto> {
    const enrollment = await this.enrollment_repository.findOne({
      where: { id, education_id: access.education_id },
      relations: { group: true, student: true },
    });

    if (!enrollment) {
      throw new NotFoundException(`Enrollment with id ${id} not found`);
    }

    if (dto.joined_at !== undefined) enrollment.joined_at = dto.joined_at;
    if (dto.left_at !== undefined) enrollment.left_at = dto.left_at;
    if (dto.monthly_price !== undefined) enrollment.monthly_price = dto.monthly_price;
    if (dto.first_month_price !== undefined) enrollment.first_month_price = dto.first_month_price;

    if (enrollment.left_at && enrollment.left_at < enrollment.joined_at) {
      throw new BadRequestException('Chiqish sanasi qoshilgan sanadan oldin bolmasligi kerak');
    }

    await this.enrollment_repository.update(enrollment.id, {
      joined_at: enrollment.joined_at,
      left_at: enrollment.left_at,
      monthly_price: enrollment.monthly_price,
      first_month_price: enrollment.first_month_price,
    });

    return toResponse(enrollment);
  }
}

function toResponse(enrollment: EnrollmentEntity): EnrollmentResponseDto {
  return {
    id: enrollment.id,
    group: {
      id: enrollment.group.id,
      name: enrollment.group.name,
      status: enrollment.group.status,
    },
    student: {
      id: enrollment.student.id,
      first_name: enrollment.student.first_name,
      last_name: enrollment.student.last_name,
      phone_number: enrollment.student.phone_number,
      parent_phone: enrollment.student.parent_phone,
    },
    joined_at: enrollment.joined_at,
    left_at: enrollment.left_at,
    monthly_price: enrollment.monthly_price,
    first_month_price:
      enrollment.first_month_price === null ? null : Number(enrollment.first_month_price),
  };
}
