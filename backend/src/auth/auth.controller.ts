import { Controller, Post, Body, Get, Query, Req, UseGuards } from '@nestjs/common';
import { IsOptional, IsString, IsUUID, MinLength } from 'class-validator';
import { AuthService } from './auth.service';
import { AdminGuard } from './admin.guard';
import { JwtAuthGuard } from './jwt-auth.guard';

class LoginDto {
  // Numero de telephone, ou email
  @IsString()
  identifier: string;

  @IsString()
  @MinLength(8)
  password: string;
}

class GoogleLoginDto {
  @IsString()
  idToken: string;
}

class ForgotPasswordDto {
  // Numero de telephone, ou email
  @IsString()
  identifier: string;
}

class ResetLinkDto {
  @IsOptional()
  @IsUUID()
  userId?: string;

  @IsOptional()
  @IsString()
  identifier?: string;
}

class ResetPasswordDto {
  @IsString()
  token: string;

  @IsString()
  @MinLength(8)
  password: string;
}

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('login')
  login(@Body() body: LoginDto) {
    return this.authService.login(body.identifier, body.password);
  }

  @Post('google')
  google(@Body() body: GoogleLoginDto) {
    return this.authService.loginWithGoogle(body.idToken);
  }

  @Post('forgot-password')
  forgotPassword(@Body() body: ForgotPasswordDto) {
    return this.authService.forgotPassword(body.identifier);
  }

  @UseGuards(JwtAuthGuard, AdminGuard)
  @Post('admin/reset-link')
  createResetLink(@Body() body: ResetLinkDto, @Req() req: { user: { id: string } }) {
    return this.authService.createResetLink(body, req.user.id);
  }

  @Get('verify-reset-token')
  verifyResetToken(@Query('token') token: string) {
    return this.authService.verifyResetToken(token);
  }

  @Post('reset-password')
  resetPassword(@Body() body: ResetPasswordDto) {
    return this.authService.resetPassword(body.token, body.password);
  }
}
