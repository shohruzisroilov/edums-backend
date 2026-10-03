import {
  Body,
  Controller,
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
} from '../../common/decorators/api_response.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt_auth.guard';
import { ActorAccess } from '../../common/types/auth.types';
import { personName } from '../../common/utils/names';
import {
  EnrollStudentDto,
  EnrollmentResponseDto,
  ListEnrollmentsDto,
  UpdateEnrollmentDto,
} from '../dtos/enrollment.dto';
import { EnrollmentsService } from '../services/enrollments.service';

/**
 * Who studies in which group. Changing it changes what a student is billed,
 * so it goes by students.update rather than by the group permissions.
 */
@ApiTags('Enrollments')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@ApiErrorResponses([403, 'Ruxsat yetmaydi'])
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller()
export class EnrollmentsController {
  constructor(
    private readonly enrollments_service: EnrollmentsService,
    private readonly audit_service: AuditService,
  ) {}

  @Get('groups/:group_id/students')
  @RequireAnyPermission('groups.view', 'groups.view_own', 'students.view', 'students.view_own')
  @ApiOperation({
    summary: 'Guruh oquvchilari',
    description: 'Hozir oqiyotganlar; include_left=true — chiqib ketganlar ham.',
  })
  @ApiArrayResponse(EnrollmentResponseDto)
  @ApiErrorResponses([404, 'Group not found'])
  async findForGroup(
    @Param('group_id', ParseUUIDPipe) group_id: string,
    @Query() query: ListEnrollmentsDto,
    @CurrentAccess() access: ActorAccess,
  ) {
    return {
      success: true,
      data: await this.enrollments_service.findForGroup(
        group_id,
        access,
        query.include_left,
      ),
    };
  }

  @Post('groups/:group_id/students')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('students.update')
  @ApiOperation({
    summary: 'Oquvchini guruhga qoshish',
    description:
      'Faqat faol guruhga va faol oquvchini. Oylik narx berilmasa — guruh narxi; ' +
      'kamroq qoyilsa — chegirma.',
  })
  @ApiDataResponse(EnrollmentResponseDto, { status: 201 })
  @ApiErrorResponses(
    [400, 'Guruh tugagan yoki oquvchi arxivda'],
    [404, 'Group not found'],
    [409, 'Oquvchi bu guruhda allaqachon oqiydi'],
  )
  async enroll(
    @Param('group_id', ParseUUIDPipe) group_id: string,
    @Body() dto: EnrollStudentDto,
    @CurrentAccess() access: ActorAccess,
  ) {
    const enrollment = await this.enrollments_service.enroll(group_id, dto, access);
    await this.audit_service.record(
      { access },
      {
        action: 'enrollment.create',
        entity_id: enrollment.id,
        summary: `${personName(enrollment.student)} → ${enrollment.group.name}`,
        details: { joined_at: enrollment.joined_at, monthly_price: enrollment.monthly_price },
      },
    );

    return { success: true, data: enrollment };
  }

  @Patch('enrollments/:id')
  @RequirePermissions('students.update')
  @ApiOperation({
    summary: 'Guruhdagi davrni ozgartirish',
    description:
      'left_at — oquvchi guruhdan chiqdi (oylik hisob shu oy bilan tugaydi). ' +
      'monthly_price — chegirma. Chiqqan oquvchini qaytarish — yangi qoshish.',
  })
  @ApiDataResponse(EnrollmentResponseDto)
  @ApiErrorResponses([400, 'Sanalar notogri'], [404, 'Enrollment not found'])
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateEnrollmentDto,
    @CurrentAccess() access: ActorAccess,
  ) {
    const enrollment = await this.enrollments_service.update(id, dto, access);
    await this.audit_service.record(
      { access },
      {
        action: 'enrollment.update',
        entity_id: enrollment.id,
        summary: `${personName(enrollment.student)} → ${enrollment.group.name}`,
        details: dto,
      },
    );

    return { success: true, data: enrollment };
  }
}
