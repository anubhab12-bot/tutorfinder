import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  FirebasePhoneAuthDto,
  ForgotPasswordDto,
  GoogleAuthDto,
  LoginDto,
  RefreshTokenDto,
  RegisterDto,
  RequestOtpDto,
  ResetPasswordDto,
  VerifyOtpDto,
} from './auth.dto';
import { AuthenticatedRequest, JwtAuthGuard } from './auth.guards';
import { AuthService } from './auth.service';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: 'Register parent (with children details) or tutor account' })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Authenticate with email & password' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('google')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Sign in / sign up using verified Google ID token' })
  googleAuth(@Body() dto: GoogleAuthDto) {
    return this.authService.googleAuth(dto);
  }

  @Post('firebase-google')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Sign in / sign up using verified Firebase Google ID token' })
  firebaseGoogleAuth(@Body() dto: GoogleAuthDto) {
    return this.authService.firebaseGoogleAuth(dto);
  }

  @Post('mobile/request-otp')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request a hashed, expiring 6-digit OTP for mobile login' })
  requestOtp(@Body() dto: RequestOtpDto) {
    return this.authService.requestMobileOtp(dto);
  }

  @Post('mobile/verify-otp')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify mobile OTP and issue access + refresh tokens' })
  verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.authService.verifyMobileOtp(dto);
  }

  @Post('firebase-phone')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify Firebase Phone Auth ID token and issue access + refresh tokens' })
  firebasePhoneAuth(@Body() dto: FirebasePhoneAuthDto) {
    return this.authService.firebasePhoneAuth(dto);
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify email + registered phone and issue a 10-min recovery code' })
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset account password using a valid recovery code' })
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate refresh token and issue a new access token' })
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto.refreshToken);
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoke refresh token and log out' })
  logout(@Req() req: AuthenticatedRequest) {
    return this.authService.logout(req.user!.sub);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get authenticated user profile summary' })
  me(@Req() req: AuthenticatedRequest) {
    return this.authService.getMe(req.user!.sub);
  }
}
