import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class PasswordResetMailService {
  constructor(private config: ConfigService) {}

  assertConfigured() {
    if (!this.config.get<string>('SMTP_HOST') || !this.config.get<string>('SMTP_FROM') ||
        !this.config.get<string>('FRONTEND_URL')) {
      throw new ServiceUnavailableException(
        'La reinitialisation par email est indisponible. Contacte un administrateur.',
      );
    }
  }

  async send(email: string, token: string) {
    this.assertConfigured();
    const port = Number(this.config.get<string>('SMTP_PORT') || '587');
    const user = this.config.get<string>('SMTP_USER');
    const secure = port === 465;
    const transport = nodemailer.createTransport({
      host: this.config.get<string>('SMTP_HOST'),
      port,
      secure,
      requireTLS: !secure,
      ...(user ? { auth: { user, pass: this.config.get<string>('SMTP_PASSWORD') } } : {}),
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
      logger: false,
      debug: false,
      disableFileAccess: true,
      disableUrlAccess: true,
    });
    const url = new URL('/reinitialiser-mot-de-passe', this.config.get<string>('FRONTEND_URL'));
    if (!['http:', 'https:'].includes(url.protocol) ||
        (this.config.get<string>('NODE_ENV') === 'production' && url.protocol !== 'https:')) {
      throw new Error('FRONTEND_URL doit utiliser HTTPS en production.');
    }
    url.searchParams.set('token', token);
    await transport.sendMail({
      from: this.config.get<string>('SMTP_FROM'),
      to: { address: email, name: '' },
      subject: 'Amani — reinitialisation du mot de passe',
      text: `Pour choisir un nouveau mot de passe : ${url.toString()}\n\nCe lien expire dans une heure. Si tu n'as pas fait cette demande, ignore ce message.`,
    });
  }
}
