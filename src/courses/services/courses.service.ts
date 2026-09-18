import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { PaginatedResult, paginated } from '../../common/dtos/pagination.dto';
import { AuthTokenPayload } from '../../common/types/auth.types';
import { UserService } from '../../users/services/users.service';
import { CourseEntity } from '../entities/course.entity';
import { CreateCourseDto, ListCoursesDto, UpdateCourseDto } from '../dtos/course.dto';

@Injectable()
export class CoursesService {
  constructor(
    @InjectRepository(CourseEntity)
    private readonly course_repository: Repository<CourseEntity>,
    private readonly user_service: UserService,
  ) {}

  async findAll(
    query: ListCoursesDto,
    actor: AuthTokenPayload,
  ): Promise<PaginatedResult<CourseEntity>> {
    const qb = this.course_repository.createQueryBuilder('course');

    const education_id = await this.resolveReadEducation(query.education_id, actor);
    if (education_id) {
      qb.andWhere('course.education_id = :education_id', { education_id });
    }

    if (query.search) {
      qb.andWhere('course.name ILIKE :search', { search: `%${query.search}%` });
    }
    if (query.status) {
      qb.andWhere('course.status = :status', { status: query.status });
    }

    const [data, count] = await qb
      .orderBy('course.name', 'ASC')
      .take(query.limit)
      .skip(query.offset)
      .getManyAndCount();

    return paginated(data, count, query);
  }

  async findOne(id: string, actor: AuthTokenPayload): Promise<CourseEntity> {
    const course = await this.course_repository.findOne({ where: { id } });

    if (!course) {
      throw new NotFoundException(`Course with id ${id} not found`);
    }

    await this.assertVisible(course, actor);

    return course;
  }

  async create(dto: CreateCourseDto, actor: AuthTokenPayload): Promise<CourseEntity> {
    const education_id = await this.resolveWriteEducation(dto.education_id, actor);

    await this.assertNameIsFree(dto.name, education_id);

    const course = this.course_repository.create({ ...dto, education_id });

    return this.course_repository.save(course);
  }

  async update(id: string, dto: UpdateCourseDto, actor: AuthTokenPayload): Promise<CourseEntity> {
    const course = await this.findOne(id, actor);

    if (dto.name && dto.name !== course.name) {
      await this.assertNameIsFree(dto.name, course.education_id, id);
    }

    Object.assign(course, dto);

    return this.course_repository.save(course);
  }

  async remove(id: string, actor: AuthTokenPayload): Promise<void> {
    const course = await this.findOne(id, actor);
    await this.course_repository.softRemove(course);
  }

  /** Loads a course and checks it belongs to the given organisation. */
  async findForEducation(id: string, education_id: string): Promise<CourseEntity> {
    const course = await this.course_repository.findOne({ where: { id } });

    if (!course) {
      throw new NotFoundException(`Course with id ${id} not found`);
    }
    if (course.education_id !== education_id) {
      throw new BadRequestException('Kurs boshqa talim tashkilotiga tegishli');
    }

    return course;
  }

  /** Which organisation a listing may read, or undefined for every one. */
  private async resolveReadEducation(
    requested: string | undefined,
    actor: AuthTokenPayload,
  ): Promise<string | undefined> {
    const scope = await this.user_service.resolveScope(actor);

    if (scope.kind === 'all') {
      return requested;
    }

    if (requested && requested !== scope.education_id) {
      throw new ForbiddenException('Boshqa tashkilot kurslari korilmaydi');
    }

    return scope.education_id;
  }

  /** A course belongs to the organisation, so branch roles never choose one. */
  private async resolveWriteEducation(
    requested: string | undefined,
    actor: AuthTokenPayload,
  ): Promise<string> {
    const scope = await this.user_service.resolveScope(actor);

    if (scope.kind === 'all') {
      if (!requested) {
        throw new BadRequestException('education_id is required for super admin');
      }
      return requested;
    }

    if (requested && requested !== scope.education_id) {
      throw new ForbiddenException('Boshqa tashkilotga kurs qoshib bolmaydi');
    }

    return scope.education_id;
  }

  private async assertVisible(course: CourseEntity, actor: AuthTokenPayload): Promise<void> {
    const scope = await this.user_service.resolveScope(actor);

    if (scope.kind === 'all') {
      return;
    }

    if (course.education_id !== scope.education_id) {
      // 404 rather than 403: confirming the row exists would leak that
      // another organisation has a course with this id.
      throw new NotFoundException(`Course with id ${course.id} not found`);
    }
  }

  private async assertNameIsFree(
    name: string,
    education_id: string,
    exclude_id?: string,
  ): Promise<void> {
    const existing = await this.course_repository.findOne({
      where: exclude_id ? { name, education_id, id: Not(exclude_id) } : { name, education_id },
      withDeleted: true,
    });

    if (existing) {
      throw new ConflictException('Bu tashkilotda shu nomli kurs allaqachon bor');
    }
  }
}
