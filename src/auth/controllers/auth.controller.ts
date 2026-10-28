import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AllowWithoutSubscription } from '../../access/decorators/allow_without_subscription.decorator';
import { CurrentAccess } from '../../access/decorators/current_access.decorator';
import { PermissionsGuard } from '../../access/guards/permissions.guard';
import { BEARER_AUTH_NAME } from '../../common/constants';
import { ApiDataResponse, ApiErrorResponses } from '../../common/decorators/api_response.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt_auth.guard';
import { ActorAccess } from '../../common/types/auth.types';
import { AuthService } from '../services/auth.service';
import { PasswordResetService } from '../services/password_reset.service';
import { RegistrationService } from '../services/registration.service';
import {
  AuthUserDto,
  ChangeOwnPasswordDto,
  LoginDto,
  LoginResponseDto,
  PasswordChangedResponseDto,
  RegisterDto,
  ResetForgottenPasswordDto,
  SendCodeResponseDto,
  SendPasswordResetCodeDto,
  SendRegistrationCodeDto,
  UpdateOwnProfileDto,
} from '../dtos/auth.dto';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth_service: AuthService,
    private readonly registration_service: RegistrationService,
    private readonly password_reset_service: PasswordResetService,
  ) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Foydalanuvchi logini',
    description:
      'Royxatdan otish endpointi yoq — hisoblarni users.create ruxsati borlar yaratadi. ' +
      'Super admin /api/super_admin/login dan foydalanadi.',
  })
  @ApiResponse({ status: 200, description: 'Login muvaffaqiyatli', type: LoginResponseDto })
  @ApiErrorResponses(
    [400, 'Validatsiya xatosi'],
    [401, 'Telefon yoki parol notogri, yoki hisob faol emas'],
    [403, 'Oquv markaz faol emas'],
    [429, 'Juda kop notogri urinish — 15 daqiqa kutish kerak'],
  )
  login(@Body() dto: LoginDto): Promise<LoginResponseDto> {
    return this.auth_service.login(dto);
  }

  @Post('register/send-code')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Royxatdan otish: SMS yoki Telegram orqali kod yuborish',
    description:
      'Raqam hali royxatdan otmagan bolishi kerak. Kod 5 daqiqa amal qiladi; ' +
      'qayta yuborish — 60 soniyadan keyin, soatiga 5 martagacha.',
  })
  @ApiResponse({ status: 200, type: SendCodeResponseDto })
  @ApiErrorResponses(
    [400, 'Validatsiya xatosi'],
    [409, 'Raqam band'],
    [429, 'Kod yaqinda yuborilgan yoki so`rovlar ko`payib ketdi'],
    [503, 'Kod yuborib bolmadi'],
  )
  sendCode(@Body() dto: SendRegistrationCodeDto, @Ip() ip: string): Promise<SendCodeResponseDto> {
    return this.registration_service.sendCode(dto.phone_number, ip, dto.channel);
  }

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Royxatdan otish (landing page)',
    description:
      'Yangi oquv markaz, uning Owner roli va birinchi foydalanuvchisi yaratiladi hamda ' +
      'bepul sinov muddati (platforma sozlamalari, standart 30 kun) boshlanadi. ' +
      'Javob — login bilan bir xil.',
  })
  @ApiResponse({ status: 201, type: LoginResponseDto })
  @ApiErrorResponses([400, 'Kod notogri yoki eskirgan'], [409, 'Raqam band'])
  register(@Body() dto: RegisterDto): Promise<LoginResponseDto> {
    return this.registration_service.register(dto);
  }

  @Post('password/send-code')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Parolni unutdim: SMS yoki Telegram orqali kod yuborish',
    description:
      'Kod login telefoniga yuboriladi. Kod 5 daqiqa amal qiladi; qayta yuborish — ' +
      '60 soniyadan keyin, soatiga 5 martagacha (royxatdan otish kodlari bilan birga).',
  })
  @ApiResponse({ status: 200, type: SendCodeResponseDto })
  @ApiErrorResponses(
    [400, 'Validatsiya xatosi'],
    [403, 'Hisob faol emas'],
    [404, 'Bu raqam bilan hisob topilmadi'],
    [429, 'Kod yaqinda yuborilgan yoki so`rovlar ko`payib ketdi'],
    [503, 'Kod yuborib bolmadi'],
  )
  sendPasswordResetCode(
    @Body() dto: SendPasswordResetCodeDto,
    @Ip() ip: string,
  ): Promise<SendCodeResponseDto> {
    return this.password_reset_service.sendCode(dto.phone_number, ip, dto.channel);
  }

  @Post('password/reset')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Parolni unutdim: yangi parol',
    description:
      'Kod togri bolsa parol almashtiriladi, login urinishlari limiti tozalanadi va ' +
      'foydalanuvchi darhol tizimga kiradi — javob login bilan bir xil.',
  })
  @ApiResponse({ status: 200, type: LoginResponseDto })
  @ApiErrorResponses(
    [400, 'Kod notogri yoki eskirgan'],
    [403, 'Hisob yoki oquv markaz faol emas'],
    [404, 'Bu raqam bilan hisob topilmadi'],
  )
  resetPassword(@Body() dto: ResetForgottenPasswordDto): Promise<LoginResponseDto> {
    return this.password_reset_service.reset(dto);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @AllowWithoutSubscription()
  @ApiBearerAuth(BEARER_AUTH_NAME)
  @ApiOperation({
    summary: 'Joriy foydalanuvchi, rollari va ruxsatlari',
    description:
      'permissions — barcha rollardagi ruxsatlar birlashmasi; Owner uchun toliq katalog.',
  })
  @ApiDataResponse(AuthUserDto)
  @ApiErrorResponses([401, 'Token yoq yoki yaroqsiz'], [403, 'Oquv markaz faol emas'])
  async me(@CurrentAccess() access: ActorAccess) {
    return { success: true, data: await this.auth_service.getProfile(access.user_id) };
  }

  @Patch('me')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @AllowWithoutSubscription()
  @ApiBearerAuth(BEARER_AUTH_NAME)
  @ApiOperation({ summary: 'Oz ismi, familiyasi va rasmini ozgartirish' })
  @ApiDataResponse(AuthUserDto)
  @ApiErrorResponses([400, 'Validatsiya xatosi'], [401, 'Token yoq yoki yaroqsiz'])
  async updateMe(@Body() dto: UpdateOwnProfileDto, @CurrentAccess() access: ActorAccess) {
    return { success: true, data: await this.auth_service.updateProfile(access.user_id, dto) };
  }

  @Patch('me/password')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @AllowWithoutSubscription()
  @ApiBearerAuth(BEARER_AUTH_NAME)
  @ApiOperation({
    summary: 'Oz parolini almashtirish',
    description:
      'Boshqa qurilmalardagi sessiyalar tugaydi. Javobdagi yangi token bilan shu sessiya davom etadi.',
  })
  @ApiResponse({
    status: 200,
    description: 'Parol almashtirildi',
    type: PasswordChangedResponseDto,
  })
  @ApiErrorResponses([400, 'Joriy parol notogri'], [401, 'Token yoq yoki yaroqsiz'])
  async changePassword(
    @Body() dto: ChangeOwnPasswordDto,
    @CurrentAccess() access: ActorAccess,
  ): Promise<PasswordChangedResponseDto> {
    const token = await this.auth_service.changePassword(
      access.user_id,
      dto.current_password,
      dto.new_password,
    );

    return { success: true, message: 'Password changed', token };
  }
}
