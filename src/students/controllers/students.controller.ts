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
import { StudentsService } from '../services/students.service';
import { StudentEntity } from '../entities/student.entity';
import { CreateStudentDto, ListStudentsDto, UpdateStudentDto } from '../dtos/student.dto';

@ApiTags('Students')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@ApiErrorResponses([403, 'Bu rol uchun ruxsat yoq'])
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('students')
export class StudentsController {
  constructor(private readonly students_service: StudentsService) {}

  @Get()
  @Roles(SUPER_ADMIN_ROLE, UserRole.OWNER, UserRole.ADMINISTRATOR, UserRole.TEACHER)
  @ApiOperation({
    summary: 'Oquvchilar royxati',
    description:
      'Owner oz tashkilotining barcha filiallaridagi oquvchilarni koradi; administrator ' +
      'va teacher faqat ozi biriktirilgan filiallarni.',
  })
  @ApiPaginatedResponse(StudentEntity)
  findAll(@Query() query: ListStudentsDto, @CurrentUser() actor: AuthTokenPayload) {
    return this.students_service.findAll(query, actor);
  }

  @Get(':id')
  @Roles(SUPER_ADMIN_ROLE, UserRole.OWNER, UserRole.ADMINISTRATOR, UserRole.TEACHER)
  @ApiOperation({ summary: 'Oquvchini ID boyicha olish' })
  @ApiDataResponse(StudentEntity)
  @ApiErrorResponses([404, 'Student not found'])
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthTokenPayload) {
    return { success: true, data: await this.students_service.findOne(id, actor) };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.OWNER, UserRole.ADMINISTRATOR, UserRole.TEACHER)
  @ApiOperation({
    summary: 'Oquvchi qoshish',
    description:
      'Oquvchi login qilmaydi — parol maydoni yoq. Administrator va teacher ozi ' +
      'masul filialiga qosha oladi, owner esa tashkilotning istalgan filialiga. ' +
      'Super admin qosha olmaydi: oquvchini filialning ozi royxatga oladi.',
  })
  @ApiDataResponse(StudentEntity, { status: 201, description: 'Oquvchi qoshildi' })
  @ApiErrorResponses(
    [400, 'Validatsiya xatosi yoki education_center_id yoq'],
    [404, 'Education center not found'],
    [409, 'Bu markazda shu telefon raqami band'],
  )
  async create(@Body() dto: CreateStudentDto, @CurrentUser() actor: AuthTokenPayload) {
    return { success: true, data: await this.students_service.create(dto, actor) };
  }

  @Patch(':id')
  @Roles(SUPER_ADMIN_ROLE, UserRole.OWNER, UserRole.ADMINISTRATOR)
  @ApiOperation({ summary: 'Oquvchini tahrirlash' })
  @ApiDataResponse(StudentEntity, { description: 'Oquvchi yangilandi' })
  @ApiErrorResponses(
    [400, 'Validatsiya xatosi'],
    [404, 'Student not found'],
    [409, 'Bu markazda shu telefon raqami band'],
  )
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStudentDto,
    @CurrentUser() actor: AuthTokenPayload,
  ) {
    return { success: true, data: await this.students_service.update(id, dto, actor) };
  }

  @Delete(':id')
  @Roles(SUPER_ADMIN_ROLE, UserRole.OWNER, UserRole.ADMINISTRATOR)
  @ApiOperation({ summary: 'Oquvchini ochirish', description: 'Soft delete.' })
  @ApiDataResponse(MessageResponseDto, { description: 'Oquvchi ochirildi' })
  @ApiErrorResponses([404, 'Student not found'])
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthTokenPayload) {
    await this.students_service.remove(id, actor);

    return { success: true, message: 'Student deleted' };
  }
}
