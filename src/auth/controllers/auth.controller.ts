import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { BEARER_AUTH_NAME } from '../../common/constants';
import { CurrentUser } from '../../common/decorators/current_user.decorator';
import { ApiDataResponse, ApiErrorResponses } from '../../common/decorators/api_response.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt_auth.guard';
import { AuthTokenPayload } from '../../common/types/auth.types';
import { AuthService } from '../services/auth.service';
import { AuthUserDto, LoginDto, LoginResponseDto } from '../dtos/auth.dto';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth_service: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Xodim logini (owner / administrator / teacher)',
    description:
      'Royxatdan otish endpointi yoq — hisoblarni faqat super admin /api/users orqali yaratadi. ' +
      'Super adminning ozi /api/super_admin/login dan foydalanadi.',
  })
  @ApiResponse({ status: 200, description: 'Login muvaffaqiyatli', type: LoginResponseDto })
  @ApiErrorResponses(
    [400, 'Validatsiya xatosi'],
    [401, 'Telefon yoki parol notogri, yoki hisob faol emas'],
  )
  login(@Body() dto: LoginDto): Promise<LoginResponseDto> {
    return this.auth_service.login(dto);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth(BEARER_AUTH_NAME)
  @ApiOperation({ summary: 'Joriy foydalanuvchi profili' })
  @ApiDataResponse(AuthUserDto)
  @ApiErrorResponses([401, 'Token yoq yoki yaroqsiz'], [404, 'Hisob topilmadi'])
  async me(@CurrentUser() user: AuthTokenPayload) {
    return { success: true, data: await this.auth_service.getProfile(user.id) };
  }
}
