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
import { CurrentAccess } from '../../access/decorators/current_access.decorator';
import {
  RequireAnyPermission,
  RequirePermissions,
} from '../../access/decorators/require_permissions.decorator';
import { PermissionsGuard } from '../../access/guards/permissions.guard';
import { AuditService } from '../../audit/services/audit.service';
import { BEARER_AUTH_NAME } from '../../common/constants';
import {
  ApiArrayResponse,
  ApiAuthErrors,
  ApiDataResponse,
  ApiErrorResponses,
  ApiPaginatedResponse,
} from '../../common/decorators/api_response.decorator';
import { MessageResponseDto } from '../../common/dtos/error_response.dto';
import { JwtAuthGuard } from '../../common/guards/jwt_auth.guard';
import { ActorAccess } from '../../common/types/auth.types';
import { personName } from '../../common/utils/names';
import { EnrollmentResponseDto } from '../dtos/enrollment.dto';
import {
  CreateStudentDto,
  ListStudentsDto,
  StudentResponseDto,
  UpdateStudentDto,
} from '../dtos/student.dto';
import { EnrollmentsService } from '../services/enrollments.service';
import { StudentsService } from '../services/students.service';

@ApiTags('Students')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@ApiErrorResponses([403, 'Ruxsat yetmaydi'])
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('students')
export class StudentsController {
  constructor(
    private readonly students_service: StudentsService,
    private readonly enrollments_service: EnrollmentsService,
    private readonly audit_service: AuditService,
  ) {}

  @Get()
  @RequireAnyPermission('students.view', 'students.view_own')
  @ApiOperation({
    summary: 'Oquvchilar',
    description:
      'Ism, familiya, telefon yoki ota-ona telefoni boyicha qidiruv; filial, holat va ' +
      'guruh (hozir oqiyotganlar) boyicha filter. Har birida hozirgi guruhlari; ' +
      'payments.view bolsa — balansi ham.',
  })
  @ApiPaginatedResponse(StudentResponseDto)
  findAll(@Query() query: ListStudentsDto, @CurrentAccess() access: ActorAccess) {
    return this.students_service.findAll(query, access, {
      with_balance: access.is_owner || access.permissions.has('payments.view'),
    });
  }

  @Get(':id')
  @RequireAnyPermission('students.view', 'students.view_own')
  @ApiOperation({ summary: 'Oquvchini ID boyicha olish' })
  @ApiDataResponse(StudentResponseDto)
  @ApiErrorResponses([404, 'Student not found'])
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentAccess() access: ActorAccess) {
    return { success: true, data: await this.students_service.findOne(id, access) };
  }

  @Get(':id/enrollments')
  @RequireAnyPermission('students.view', 'students.view_own')
  @ApiOperation({
    summary: 'Oquvchining guruhlari tarixi',
    description: 'Barcha davrlar — chiqib ketganlari ham, yangisi birinchi.',
  })
  @ApiArrayResponse(EnrollmentResponseDto)
  @ApiErrorResponses([404, 'Student not found'])
  async findEnrollments(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentAccess() access: ActorAccess,
  ) {
    return {
      success: true,
      data: await this.enrollments_service.findForStudent(id, access),
    };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('students.create')
  @ApiOperation({
    summary: 'Oquvchi qoshish',
    description: 'Oquvchi yoki ota-ona telefonidan kamida bittasi shart.',
  })
  @ApiDataResponse(StudentResponseDto, { status: 201 })
  @ApiErrorResponses([400, 'Validatsiya xatosi, telefon yoq yoki filial yaroqsiz'])
  async create(@Body() dto: CreateStudentDto, @CurrentAccess() access: ActorAccess) {
    const student = await this.students_service.create(dto, access);
    await this.audit_service.record(
      { access },
      { action: 'student.create', entity_id: student.id, summary: personName(student) },
    );

    return {
      success: true,
      data: await this.students_service.findOne(student.id, {
        education_id: access.education_id,
        is_owner: true,
      } as ActorAccess),
    };
  }

  @Patch(':id')
  @RequirePermissions('students.update')
  @ApiOperation({ summary: 'Oquvchini tahrirlash', description: 'status: archived — arxivlash.' })
  @ApiDataResponse(StudentResponseDto)
  @ApiErrorResponses([400, 'Validatsiya xatosi'], [404, 'Student not found'])
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStudentDto,
    @CurrentAccess() access: ActorAccess,
  ) {
    const student = await this.students_service.update(id, dto, access);
    await this.audit_service.record(
      { access },
      {
        action: 'student.update',
        entity_id: student.id,
        summary: personName(student),
        details: dto,
      },
    );

    return { success: true, data: student };
  }

  @Delete(':id')
  @RequirePermissions('students.delete')
  @ApiOperation({
    summary: 'Oquvchini ochirish',
    description: 'Faqat hech qanday tarixi yoq oquvchi; aks holda 409 — arxivlang.',
  })
  @ApiDataResponse(MessageResponseDto)
  @ApiErrorResponses([404, 'Student not found'], [409, 'Oquvchining tarixi bor'])
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentAccess() access: ActorAccess) {
    const student = await this.students_service.remove(id, access.education_id);
    await this.audit_service.record(
      { access },
      { action: 'student.delete', entity_id: student.id, summary: personName(student) },
    );

    return { success: true, message: 'Student deleted' };
  }
}
