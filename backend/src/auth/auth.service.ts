import { Injectable, UnauthorizedException, BadRequestException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { OAuth2Client } from 'google-auth-library';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { UsersService } from '../users/users.service';
import { User } from '../users/entities/user.entity';
import { PasswordResetMailService } from './password-reset-mail.service';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private googleClient: OAuth2Client;

  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private config: ConfigService,
    private resetMail: PasswordResetMailService,
  ) {
    this.googleClient = new OAuth2Client(this.config.get<string>('GOOGLE_CLIENT_ID'));
  }

  async login(email: string, password: string) {
    const user = await this.usersService.findByEmail(email);
    if (!user?.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new UnauthorizedException('Email ou mot de passe incorrect');
    }
    return this.issueToken(user);
  }

  async loginWithGoogle(idToken: string) {
    const clientId = this.config.get<string>('GOOGLE_CLIENT_ID');
    if (!clientId) {
      throw new UnauthorizedException('Connexion Google non configuree sur le serveur');
    }

    let payload: {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };
    try {
      const ticket = await this.googleClient.verifyIdToken({
        idToken,
        audience: clientId,
      });
      payload = ticket.getPayload() ?? {};
    } catch {
      throw new UnauthorizedException('Jeton Google invalide');
    }

    if (!payload.sub || !payload.email || !payload.email_verified) {
      throw new UnauthorizedException('Compte Google incomplet ou email non verifie');
    }

    const user = await this.usersService.findOrCreateFromGoogle({
      googleId: payload.sub,
      email: payload.email,
      fullName: payload.name || payload.email.split('@')[0],
      avatarUrl: payload.picture,
    });

    return this.issueToken(user);
  }

  /** Le jeton n'est remis qu'au proprietaire de l'adresse email. */
  async forgotPassword(email: string) {
    this.resetMail.assertConfigured();
    const generic = {
      message:
        'Si un compte avec mot de passe existe pour cet email, un lien de reinitialisation sera envoye. Verifie aussi les courriers indesirables.',
    };

    const user = await this.usersService.findByEmail(email.trim());
    if (!user?.passwordHash) return generic;

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = this.hashResetToken(rawToken);
    const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 h
    await this.usersService.setPasswordResetToken(user.id, tokenHash, expires);

    try {
      await this.resetMail.send(user.email, rawToken);
    } catch {
      // Ne pas logger le lien, le jeton, l'email ou le message SMTP.
      this.logger.error('Echec de livraison d’un email de reinitialisation.');
    }
    return generic;
  }

  async resetPassword(token: string, newPassword: string) {
    if (!token?.trim()) {
      throw new BadRequestException('Lien de reinitialisation invalide');
    }
    if (!newPassword || newPassword.length < 8 || Buffer.byteLength(newPassword, 'utf8') > 72) {
      throw new BadRequestException('Le mot de passe doit contenir au moins 8 caracteres et au plus 72 octets');
    }

    const user = await this.requireValidResetToken(token);
    await this.usersService.consumePasswordResetToken(user.id, this.hashResetToken(token.trim()), newPassword);
    return { message: 'Mot de passe mis a jour. Tu peux te connecter.' };
  }

  /** Verifie le token avant d'afficher le formulaire de reset */
  async verifyResetToken(token: string) {
    if (!/^[a-f0-9]{64}$/.test(token?.trim() || '')) {
      throw new BadRequestException('Lien de reinitialisation invalide');
    }
    const user = await this.requireValidResetToken(token);
    return {
      valid: true as const,
      email: this.maskEmail(user.email),
      expiresAt: user.passwordResetExpires?.toISOString() ?? null,
    };
  }

  private async requireValidResetToken(token: string) {
    if (!/^[a-f0-9]{64}$/.test(token?.trim() || '')) {
      throw new BadRequestException('Lien de reinitialisation invalide');
    }
    const tokenHash = this.hashResetToken(token.trim());
    const user = await this.usersService.findByValidPasswordResetToken(tokenHash);
    if (!user) {
      throw new BadRequestException('Lien expire ou invalide. Demande un nouveau reset.');
    }
    return user;
  }

  private maskEmail(email: string) {
    const [local, domain] = email.split('@');
    if (!domain) return '***';
    const visible = local.slice(0, Math.min(2, local.length));
    return `${visible}***@${domain}`;
  }

  private hashResetToken(token: string) {
    // Invalide les anciens jetons qui pouvaient etre exposes par l'API.
    return crypto.createHash('sha256').update(`amani-password-reset-v2:${token}`).digest('hex');
  }

  private issueToken(user: User) {
    const payload = { sub: user.id, role: user.role };
    const publicUser = this.usersService.toPublic(user);
    return {
      accessToken: this.jwtService.sign(payload),
      user: {
        id: publicUser.id,
        fullName: publicUser.fullName,
        role: publicUser.role,
        verificationStatus: publicUser.verificationStatus,
      },
    };
  }
}
