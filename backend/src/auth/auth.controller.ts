import { Controller, Post, Body, Get, Query, Req, UseGuards } from '@nestjs/common';
import { IsIn, IsOptional, IsString, IsUUID, Matches, MinLength, MaxLength } from 'class-validator';
import { AuthService } from './auth.service';
import { AuthRateLimitGuard } from './auth-rate-limit.guard';
import { AdminGuard } from './admin.guard';
import { JwtAuthGuard } from './jwt-auth.guard';

class LoginDto {
  // Numero de telephone (email : anciens comptes sans numero)
  @IsString()
  @MaxLength(254)
  identifier: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password: string;
}

class GoogleLoginDto {
  @IsString()
  @MaxLength(8192)
  idToken: string;
}

class ForgotPasswordDto {
  // Numero de telephone (email : anciens comptes sans numero)
  @IsString()
  @MaxLength(254)
  identifier: string;

  // 'sms' : le client sait saisir un code. Sinon, demande transmise a l'admin.
  @IsOptional()
  @IsIn(['sms'])
  channel?: 'sms';
}

class VerifyResetCodeDto {
  @Matches(/^[a-f0-9]{64}$/, { message: 'Demande invalide. Redemande un code.' })
  requestId: string;

  @Matches(/^\d{6}$/, { message: 'Le code contient 6 chiffres.' })
  code: string;
}

class ResetLinkDto {
  @IsOptional()
  @IsUUID()
  userId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(254)
  identifier?: string;
}

class ResetPasswordDto {
  @IsString()
  @MaxLength(128)
  token: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password: string;
}

@Controller('auth')
@UseGuards(AuthRateLimitGuard)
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
    return this.authService.forgotPassword(body.identifier, body.channel);
  }

  @Post('verify-reset-code')
  verifyResetCode(@Body() body: VerifyResetCodeDto) {
    return this.authService.verifyResetCode(body.requestId, body.code);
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
