import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './strategies/jwt.strategy';
import { ActivityModule } from '../activity/activity.module';
import { UsersModule } from '../users/users.module';
import { getJwtSecret } from '../config/security';
import { PasswordResetMailService } from './password-reset-mail.service';
import { AuthRateLimitGuard } from './auth-rate-limit.guard';
import { Infobip2faService } from './infobip-2fa.service';
import { PasswordResetSmsService } from './password-reset-sms.service';

@Module({
  imports: [
    UsersModule,
    ActivityModule,
    PassportModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: getJwtSecret(config),
        signOptions: {
          expiresIn: config.get<string>('JWT_EXPIRES_IN') || '7d',
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtStrategy,
    PasswordResetMailService,
    AuthRateLimitGuard,
    Infobip2faService,
    PasswordResetSmsService,
  ],
})
export class AuthModule {}
