import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { BEARER_AUTH_NAME } from '../../common/constants';
import { ApiErrorResponses } from '../../common/decorators/api_response.decorator';
import { SuperAdminAuthGuard } from '../guards/super_admin_auth.guard';
import { SuperAdminService } from '../services/super_admin.service';
import {
  SuperAdminLoginDto,
  SuperAdminLoginResponse,
  SuperAdminTokenPayload,
  VerifyTokenResponseDto,
} from '../dtos/super_admin.dto';

// The api prefix is applied globally in main.ts - repeating it here would
// produce /api/api/super_admin.
@ApiTags('Super Admin')
@Controller('super_admin')
export class SuperAdminController {
  constructor(private readonly super_admin_service: SuperAdminService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Super Admin login',
    description: 'Telefon va parol boyicha JWT token qaytaradi.',
  })
  @ApiResponse({ status: 200, description: 'Login muvaffaqiyatli', type: SuperAdminLoginResponse })
  @ApiErrorResponses(
    [400, 'Validatsiya xatosi'],
    [401, 'Telefon yoki parol notogri'],
    [429, 'Juda kop notogri urinish — 15 daqiqa kutish kerak'],
  )
  async login(@Body() login_dto: SuperAdminLoginDto): Promise<SuperAdminLoginResponse> {
    return this.super_admin_service.login(login_dto);
  }

  @Get('verify_token')
  @UseGuards(SuperAdminAuthGuard)
  @ApiBearerAuth(BEARER_AUTH_NAME)
  @ApiOperation({ summary: 'Tokenni tekshirish' })
  @ApiResponse({ status: 200, description: 'Token yaroqli', type: VerifyTokenResponseDto })
  @ApiErrorResponses([401, 'Token yoq, yaroqsiz yoki muddati otgan'])
  verify_token(@Req() request: Request & { user: SuperAdminTokenPayload }): VerifyTokenResponseDto {
    // The guard has already verified the signature, expiry and token type.
    return {
      valid: true,
      id: request.user.id,
      phone_number: request.user.phone_number,
    };
  }
}
