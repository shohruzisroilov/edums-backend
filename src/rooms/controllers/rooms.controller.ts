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
import { CreateRoomDto, ListRoomsDto, UpdateRoomDto } from '../dtos/room.dto';
import { RoomEntity } from '../entities/room.entity';
import { RoomsService } from '../services/rooms.service';

/** Rooms are part of a branch's setup, so they go by the branch permissions. */
@ApiTags('Rooms')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@ApiErrorResponses([403, 'Ruxsat yetmaydi'])
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('rooms')
export class RoomsController {
  constructor(
    private readonly rooms_service: RoomsService,
    private readonly audit_service: AuditService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Xonalar',
    description: 'Login yetarli: xona tanlash guruh formasida kerak. branch_id boyicha filter.',
  })
  @ApiArrayResponse(RoomEntity)
  async findAll(@Query() query: ListRoomsDto, @CurrentAccess() access: ActorAccess) {
    return { success: true, data: await this.rooms_service.findAll(query, access.education_id) };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('branches.update')
  @ApiOperation({ summary: 'Xona qoshish', description: 'Faqat faol filialga.' })
  @ApiDataResponse(RoomEntity, { status: 201 })
  @ApiErrorResponses([400, 'Filial topilmadi yoki nofaol'], [409, 'Bu nomdagi xona bor'])
  async create(@Body() dto: CreateRoomDto, @CurrentAccess() access: ActorAccess) {
    const room = await this.rooms_service.create(dto, access.education_id);
    await this.audit_service.record(
      { access },
      { action: 'room.create', entity_id: room.id, summary: room.name, details: dto },
    );

    return { success: true, data: room };
  }

  @Patch(':id')
  @RequirePermissions('branches.update')
  @ApiOperation({ summary: 'Xonani tahrirlash', description: 'Filialini ozgartirib bolmaydi.' })
  @ApiDataResponse(RoomEntity)
  @ApiErrorResponses([404, 'Room not found'], [409, 'Bu nomdagi xona bor'])
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRoomDto,
    @CurrentAccess() access: ActorAccess,
  ) {
    const room = await this.rooms_service.update(id, dto, access.education_id);
    await this.audit_service.record(
      { access },
      { action: 'room.update', entity_id: room.id, summary: room.name, details: dto },
    );

    return { success: true, data: room };
  }

  @Delete(':id')
  @RequirePermissions('branches.update')
  @ApiOperation({ summary: 'Xonani ochirish', description: 'Guruhlari bor xona — 409.' })
  @ApiDataResponse(MessageResponseDto)
  @ApiErrorResponses([404, 'Room not found'], [409, 'Xonada guruhlar bor'])
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentAccess() access: ActorAccess) {
    const room = await this.rooms_service.remove(id, access.education_id);
    await this.audit_service.record(
      { access },
      { action: 'room.delete', entity_id: room.id, summary: room.name },
    );

    return { success: true, message: 'Room deleted' };
  }
}
