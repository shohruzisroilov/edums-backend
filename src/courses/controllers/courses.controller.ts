import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentAccess } from '../../access/decorators/current_access.decorator';
import { RequirePermissions } from '../../access/decorators/require_permissions.decorator';
import { PermissionsGuard } from '../../access/guards/permissions.guard';
import { AuditService } from '../../audit/services/audit.service';
import { BEARER_AUTH_NAME } from '../../common/constants';
import {
  ApiArrayResponse,
  ApiAuthErrors,
  ApiDataResponse,
  ApiErrorResponses,
} from '../../common/decorators/api_response.decorator';
import { MessageResponseDto } from '../../common/dtos/error_response.dto';
import { JwtAuthGuard } from '../../common/guards/jwt_auth.guard';
import { ActorAccess } from '../../common/types/auth.types';
import { CreateCourseDto, UpdateCourseDto } from '../dtos/course.dto';
import { CourseEntity } from '../entities/course.entity';
import { CoursesService } from '../services/courses.service';

@ApiTags('Courses')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@ApiErrorResponses([403, 'Ruxsat yetmaydi'])
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('courses')
export class CoursesController {
  constructor(
    private readonly courses_service: CoursesService,
    private readonly audit_service: AuditService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Markaz kurslari',
    description: 'Login yetarli: kurs tanlash guruh va lid formalarida kerak. Faollari birinchi.',
  })
  @ApiArrayResponse(CourseEntity)
  async findAll(@CurrentAccess() access: ActorAccess) {
    return { success: true, data: await this.courses_service.findAll(access.education_id) };
  }

  @Get(':id')
  @RequirePermissions('courses.view')
  @ApiOperation({ summary: 'Kursni ID boyicha olish' })
  @ApiDataResponse(CourseEntity)
  @ApiErrorResponses([404, 'Course not found'])
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentAccess() access: ActorAccess) {
    return { success: true, data: await this.courses_service.findOne(id, access.education_id) };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('courses.create')
  @ApiOperation({ summary: 'Kurs qoshish' })
  @ApiDataResponse(CourseEntity, { status: 201 })
  @ApiErrorResponses([400, 'Validatsiya xatosi'], [409, 'Bu nomdagi kurs mavjud'])
  async create(@Body() dto: CreateCourseDto, @CurrentAccess() access: ActorAccess) {
    const course = await this.courses_service.create(dto, access.education_id);
    await this.audit_service.record(
      { access },
      { action: 'course.create', entity_id: course.id, summary: course.name, details: dto },
    );

    return { success: true, data: course };
  }

  @Patch(':id')
  @RequirePermissions('courses.update')
  @ApiOperation({
    summary: 'Kursni tahrirlash',
    description: 'Narx ozgarishi ochilgan guruhlarga tasir qilmaydi — ularning ozi narxi bor.',
  })
  @ApiDataResponse(CourseEntity)
  @ApiErrorResponses([404, 'Course not found'], [409, 'Bu nomdagi kurs mavjud'])
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCourseDto,
    @CurrentAccess() access: ActorAccess,
  ) {
    const course = await this.courses_service.update(id, dto, access.education_id);
    await this.audit_service.record(
      { access },
      { action: 'course.update', entity_id: course.id, summary: course.name, details: dto },
    );

    return { success: true, data: course };
  }

  @Delete(':id')
  @RequirePermissions('courses.delete')
  @ApiOperation({ summary: 'Kursni ochirish', description: 'Guruhlari bor kurs — 409.' })
  @ApiDataResponse(MessageResponseDto)
  @ApiErrorResponses([404, 'Course not found'], [409, 'Kurs boyicha guruhlar bor'])
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentAccess() access: ActorAccess) {
    const course = await this.courses_service.remove(id, access.education_id);
    await this.audit_service.record(
      { access },
      { action: 'course.delete', entity_id: course.id, summary: course.name },
    );

    return { success: true, message: 'Course deleted' };
  }
}
