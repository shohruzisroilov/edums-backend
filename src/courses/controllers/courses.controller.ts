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
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { BEARER_AUTH_NAME } from '../../common/constants';
import { CurrentUser } from '../../common/decorators/current_user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import {
  ApiAuthErrors,
  ApiDataResponse,
  ApiErrorResponses,
  ApiPaginatedResponse,
} from '../../common/decorators/api_response.decorator';
import { MessageResponseDto } from '../../common/dtos/error_response.dto';
import { SUPER_ADMIN_ROLE, UserRole } from '../../common/enums/user_role.enum';
import { JwtAuthGuard } from '../../common/guards/jwt_auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuthTokenPayload } from '../../common/types/auth.types';
import { CoursesService } from '../services/courses.service';
import { CourseEntity } from '../entities/course.entity';
import { CreateCourseDto, ListCoursesDto, UpdateCourseDto } from '../dtos/course.dto';

@ApiTags('Courses')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@ApiErrorResponses([403, 'Bu rol uchun ruxsat yoq'])
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('courses')
export class CoursesController {
  constructor(private readonly courses_service: CoursesService) {}

  @Get()
  @Roles(SUPER_ADMIN_ROLE, UserRole.OWNER, UserRole.ADMINISTRATOR, UserRole.TEACHER)
  @ApiOperation({
    summary: 'Kurslar royxati',
    description:
      'Kurs butun tashkilotga tegishli — barcha filiallar bir xil kurslardan foydalanadi.',
  })
  @ApiPaginatedResponse(CourseEntity)
  findAll(@Query() query: ListCoursesDto, @CurrentUser() actor: AuthTokenPayload) {
    return this.courses_service.findAll(query, actor);
  }

  @Get(':id')
  @Roles(SUPER_ADMIN_ROLE, UserRole.OWNER, UserRole.ADMINISTRATOR, UserRole.TEACHER)
  @ApiOperation({ summary: 'Kursni ID boyicha olish' })
  @ApiDataResponse(CourseEntity)
  @ApiErrorResponses([404, 'Course not found'])
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthTokenPayload) {
    return { success: true, data: await this.courses_service.findOne(id, actor) };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(SUPER_ADMIN_ROLE, UserRole.OWNER)
  @ApiOperation({
    summary: 'Kurs qoshish',
    description: 'Narx va davomiylik shu yerda turadi, guruh esa kursga boglanadi.',
  })
  @ApiDataResponse(CourseEntity, { status: 201, description: 'Kurs yaratildi' })
  @ApiErrorResponses([400, 'Validatsiya xatosi'], [409, 'Bu tashkilotda shu nomli kurs bor'])
  async create(@Body() dto: CreateCourseDto, @CurrentUser() actor: AuthTokenPayload) {
    return { success: true, data: await this.courses_service.create(dto, actor) };
  }

  @Patch(':id')
  @Roles(SUPER_ADMIN_ROLE, UserRole.OWNER)
  @ApiOperation({ summary: 'Kursni tahrirlash' })
  @ApiDataResponse(CourseEntity, { description: 'Kurs yangilandi' })
  @ApiErrorResponses([400, 'Validatsiya xatosi'], [404, 'Not found'], [409, 'Nom band'])
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCourseDto,
    @CurrentUser() actor: AuthTokenPayload,
  ) {
    return { success: true, data: await this.courses_service.update(id, dto, actor) };
  }

  @Delete(':id')
  @Roles(SUPER_ADMIN_ROLE, UserRole.OWNER)
  @ApiOperation({ summary: 'Kursni ochirish', description: 'Soft delete.' })
  @ApiDataResponse(MessageResponseDto, { description: 'Kurs ochirildi' })
  @ApiErrorResponses([404, 'Course not found'])
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthTokenPayload) {
    await this.courses_service.remove(id, actor);

    return { success: true, message: 'Course deleted' };
  }
}
