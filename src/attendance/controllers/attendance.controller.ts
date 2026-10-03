import {
  Body,
  Controller,
  Get,
  Logger,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentAccess } from '../../access/decorators/current_access.decorator';
import { ANY_PERMISSIONS_KEY, RequireAnyPermission, RequirePermissions } from '../../access/decorators/require_permissions.decorator';
import { PermissionsGuard } from '../../access/guards/permissions.guard';
import { AuditService } from '../../audit/services/audit.service';
import { BEARER_AUTH_NAME } from '../../common/constants';
import {
  ApiAuthErrors,
  ApiDataResponse,
  ApiErrorResponses,
} from '../../common/decorators/api_response.decorator';
import { MessageResponseDto } from '../../common/dtos/error_response.dto';
import { JwtAuthGuard } from '../../common/guards/jwt_auth.guard';
import { ActorAccess } from '../../common/types/auth.types';
import { NotificationsService } from '../../notifications/services/notifications.service';
import {
  AttendanceMonthDto,
  GroupAttendanceDto,
  MarkAttendanceDto,
  StudentAttendanceDto,
} from '../dtos/attendance.dto';
import { AttendanceService } from '../services/attendance.service';

@ApiTags('Attendance')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@ApiErrorResponses([403, 'Ruxsat yetmaydi'])
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller()
export class AttendanceController {
  private readonly logger = new Logger(AttendanceController.name);

  constructor(
    private readonly attendance_service: AttendanceService,
    private readonly audit_service: AuditService,
    private readonly notifications_service: NotificationsService,
  ) {}

  @Get('groups/:group_id/attendance')
  @RequireAnyPermission('attendance.view', 'attendance.view_own')
  @ApiOperation({
    summary: 'Guruh davomati (oy)',
    description: 'Oydagi dars kunlari va shu oyda guruhda bolgan oquvchilarning belgilari.',
  })
  @ApiDataResponse(GroupAttendanceDto)
  @ApiErrorResponses([404, 'Group not found'])
  async getGroupMonth(
    @Param('group_id', ParseUUIDPipe) group_id: string,
    @Query() query: AttendanceMonthDto,
    @CurrentAccess() access: ActorAccess,
  ) {
    return {
      success: true,
      data: await this.attendance_service.getGroupMonth(group_id, query.month, access),
    };
  }

  @Put('groups/:group_id/attendance')
  @RequireAnyPermission('attendance.mark', 'attendance.mark_own')
  @ApiOperation({
    summary: 'Davomat belgilash (bir kun)',
    description:
      'Qayta yuborilsa — ustidan yoziladi. Kelajakdagi sana, guruh muddatidan tashqari ' +
      'sana yoki shu kuni guruhda bolmagan oquvchi — 400.',
  })
  @ApiDataResponse(MessageResponseDto)
  @ApiErrorResponses([400, 'Sana yoki oquvchi yaroqsiz'], [404, 'Group not found'])
  async mark(
    @Param('group_id', ParseUUIDPipe) group_id: string,
    @Body() dto: MarkAttendanceDto,
    @CurrentAccess() access: ActorAccess,
  ) {
    const { saved, group, absent_student_ids } = await this.attendance_service.mark(
      group_id,
      dto,
      access,
    );
    await this.audit_service.record(
      { access },
      {
        action: 'attendance.mark',
        entity_id: group.id,
        summary: group.name,
        details: { date: dto.date, marked: saved, absent: absent_student_ids.length },
      },
    );

    // Not awaited: sending one SMS after another must not hold up the answer.
    // Failures are recorded per message by the service itself.
    void this.notifications_service
      .notifyAbsences(access.education_id, group, absent_student_ids, dto.date)
      .catch((error) => this.logger.error('Absence notifications failed', error?.stack));

    return { success: true, message: `${saved} ta belgi saqlandi` };
  }

  @Get('students/:id/attendance')
  @RequireAnyPermission('attendance.view', 'attendance.view_own')
  @ApiOperation({ summary: 'Oquvchi davomati (oy)', description: 'Barcha guruhlari boyicha.' })
  @ApiDataResponse(StudentAttendanceDto)
  @ApiErrorResponses([404, 'Student not found'])
  async getStudentMonth(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: AttendanceMonthDto,
    @CurrentAccess() access: ActorAccess,
  ) {
    return {
      success: true,
      data: await this.attendance_service.getStudentMonth(id, query.month, access),
    };
  }
}
