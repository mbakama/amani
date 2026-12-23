import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PhoneCode } from './phone-code.entity';
import { PhoneVerificationService } from './phone-verification.service';
import { SMS_SENDER, createSmsSender } from './sms-sender';

@Module({
  imports: [TypeOrmModule.forFeature([PhoneCode])],
  providers: [
    PhoneVerificationService,
    { provide: SMS_SENDER, inject: [ConfigService], useFactory: createSmsSender },
  ],
  exports: [PhoneVerificationService],
})
export class PhoneVerificationModule {}
