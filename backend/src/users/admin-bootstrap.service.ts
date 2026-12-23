import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UsersService } from './users.service';

@Injectable()
export class AdminBootstrapService implements OnModuleInit {
  private readonly logger = new Logger(AdminBootstrapService.name);

  constructor(
    private usersService: UsersService,
    private config: ConfigService,
  ) {}

  async onModuleInit() {
    const phone = this.config.get<string>('ADMIN_PHONE')?.trim();
    const email = this.config.get<string>('ADMIN_EMAIL')?.trim();
    const password = this.config.get<string>('ADMIN_PASSWORD');
    if ((!phone && !email) || !password) return;

    const admin = await this.usersService.ensureBootstrapAdmin(
      { phone, email },
      password,
      this.config.get<string>('ADMIN_NAME') || 'Administrateur Amani',
      this.config.get<string>('ADMIN_PASSWORD_FORCE')?.trim() === 'true',
    );
    this.logger.log(`Compte admin pret : ${admin.phone ?? admin.email}`);
  }
}
