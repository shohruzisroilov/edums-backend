import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { isForeignKeyViolation } from '../../common/utils/db_errors';
import { CreateCourseDto, UpdateCourseDto } from '../dtos/course.dto';
import { CourseEntity } from '../entities/course.entity';

@Injectable()
export class CoursesService {
  constructor(
    @InjectRepository(CourseEntity)
    private readonly course_repository: Repository<CourseEntity>,
  ) {}

  /** Few per education, so not paged. Active ones first, then by name. */
  async findAll(education_id: string): Promise<CourseEntity[]> {
    return this.course_repository.find({
      where: { education_id },
      order: { is_active: 'DESC', name: 'ASC' },
    });
  }

  async findOne(id: string, education_id: string): Promise<CourseEntity> {
    const course = await this.course_repository.findOne({ where: { id, education_id } });

    if (!course) {
      throw new NotFoundException(`Course with id ${id} not found`);
    }

    return course;
  }

  /** A course a new group may be opened for. */
  async findUsable(id: string, education_id: string): Promise<CourseEntity> {
    const course = await this.course_repository.findOne({ where: { id, education_id } });

    if (!course || !course.is_active) {
      throw new BadRequestException('Kurs topilmadi yoki nofaol');
    }

    return course;
  }

  async create(dto: CreateCourseDto, education_id: string): Promise<CourseEntity> {
    await this.assertNameIsFree(dto.name, education_id);

    return this.course_repository.save(
      this.course_repository.create({
        education_id,
        name: dto.name,
        description: dto.description ?? null,
        price: dto.price,
        duration_months: dto.duration_months ?? null,
        is_active: dto.is_active ?? true,
      }),
    );
  }

  async update(id: string, dto: UpdateCourseDto, education_id: string): Promise<CourseEntity> {
    const course = await this.findOne(id, education_id);

    if (dto.name !== undefined && dto.name.toLowerCase() !== course.name.toLowerCase()) {
      await this.assertNameIsFree(dto.name, education_id, id);
    }

    if (dto.name !== undefined) course.name = dto.name;
    if (dto.description !== undefined) course.description = dto.description;
    if (dto.price !== undefined) course.price = dto.price;
    if (dto.duration_months !== undefined) course.duration_months = dto.duration_months;
    if (dto.is_active !== undefined) course.is_active = dto.is_active;

    return this.course_repository.save(course);
  }

  /** A course with groups is refused by their foreign key; deactivate it instead. */
  async remove(id: string, education_id: string): Promise<CourseEntity> {
    const course = await this.findOne(id, education_id);

    try {
      await this.course_repository.delete({ id: course.id });
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        throw new ConflictException(
          'Bu kurs boyicha guruhlar bor — uni ochirib bolmaydi, nofaol qiling',
        );
      }
      throw error;
    }

    return course;
  }

  createDefault(manager: EntityManager, education_id: string): Promise<CourseEntity> {
    const repository = manager.getRepository(CourseEntity);

    return repository.save(
      repository.create({
        education_id,
        name: 'Ingliz tili (General English)',
        description: "Boshlang'ich namuna kurs (tahrirlashingiz yoki o'chirishingiz mumkin)",
        price: 400000,
        duration_months: 6,
        is_active: true,
      }),
    );
  }

  private async assertNameIsFree(
    name: string,
    education_id: string,
    exclude_id?: string,
  ): Promise<void> {
    const qb = this.course_repository
      .createQueryBuilder('course')
      .where('course.education_id = :education_id', { education_id })
      .andWhere('LOWER(course.name) = LOWER(:name)', { name });

    if (exclude_id) {
      qb.andWhere('course.id != :exclude_id', { exclude_id });
    }

    if (await qb.getExists()) {
      throw new ConflictException('Bu nomdagi kurs allaqachon mavjud');
    }
  }
}
