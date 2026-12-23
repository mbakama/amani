import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { OAuth2Client } from 'google-auth-library';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { UsersService } from '../users/users.service';
import { User, UserRole } from '../users/entities/user.entity';
import { ActivityService } from '../activity/activity.service';
import { ActivityType } from '../activity/entities/activity-log.entity';
import { PasswordResetSmsService } from './password-reset-sms.service';

const RESET_TTL_MS = 60 * 60 * 1000; // 1 h
const SMS_RESET_TTL_MS = 15 * 60 * 1000; // apres un code SMS valide

@Injectable()
export class AuthService {
  private googleClient: OAuth2Client;

  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private config: ConfigService,
    private activityService: ActivityService,
    private resetSms: PasswordResetSmsService,
  ) {
    this.googleClient = new OAuth2Client(this.config.get<string>('GOOGLE_CLIENT_ID'));
  }

  async login(identifier: string, password: string) {
    const user = await this.usersService.findByIdentifier(identifier);
    if (!user?.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new UnauthorizedException('Numero ou mot de passe incorrect');
    }
    // L'email ne sert qu'aux anciens comptes sans numero. Dit apres controle du mot de passe,
    // pour ne pas reveler a un tiers que le compte existe.
    if (user.phone && identifier.includes('@')) {
      throw new UnauthorizedException('Connecte-toi avec ton numero de telephone.');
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

  /**
   * Demande de reset : code par SMS si le client le demande et qu'Infobip est configure,
   * sinon signalee a l'admin, qui cree et transmet le lien.
   * Reponse toujours identique (anti-enumeration) et aucun jeton cree ici :
   * une demande anonyme ne doit pas annuler un lien deja transmis.
   */
  async forgotPassword(identifier: string, channel?: 'sms') {
    const user = await this.usersService.findByIdentifier(identifier);
    if (channel === 'sms' && this.resetSms.isConfigured()) {
      const requestId = this.resetSms.start(user, () => this.notifyAdminOfReset(user));
      return {
        message: 'Si ce compte existe, un code a 6 chiffres arrive par SMS (valable 10 min).',
        requestId,
      };
    }

    if (user) await this.notifyAdminOfReset(user);
    return {
      message:
        "Demande enregistree. Si ce compte existe, l'administrateur Amani t'enverra un lien (valide 1 h).",
    };
  }

  /** Code SMS valide : donne un jeton court pour l'ecran de nouveau mot de passe. */
  async verifyResetCode(requestId: string, code: string) {
    const userId = await this.resetSms.verify(requestId, code);
    return { token: await this.issueResetToken(userId, SMS_RESET_TTL_MS) };
  }

  /** Reserve a l'admin : le jeton en clair n'existe que dans cette reponse. */
  async createResetLink(target: { userId?: string; identifier?: string }, adminId: string) {
    const user = target.userId
      ? await this.usersService.findOne(target.userId)
      : await this.usersService.findByIdentifier(target.identifier ?? '');
    if (!user) throw new NotFoundException('Aucun compte avec ce numero ou cet email.');
    if (user.role === UserRole.ADMIN) {
      throw new BadRequestException(
        'Le mot de passe admin se change dans ton profil ou par SMS (mot de passe oublie).',
      );
    }

    const rawToken = await this.issueResetToken(user.id, RESET_TTL_MS);
    await this.activityService.log({
      type: ActivityType.PASSWORD_RESET_LINK,
      message: `Lien de mot de passe cree pour ${user.fullName}.`,
      actorId: adminId,
      subjectUserId: user.id,
      subjectLabel: user.fullName,
    });

    return {
      path: `/reinitialiser-mot-de-passe?token=${rawToken}`,
      user: {
        id: user.id,
        fullName: user.fullName,
        role: user.role,
        city: user.city,
        phone: user.phone,
        email: user.email,
      },
    };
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
      account: this.maskAccount(user),
      expiresAt: user.passwordResetExpires?.toISOString() ?? null,
    };
  }

  private async issueResetToken(userId: string, ttlMs: number) {
    const rawToken = crypto.randomBytes(32).toString('hex');
    await this.usersService.setPasswordResetToken(
      userId,
      this.hashResetToken(rawToken),
      new Date(Date.now() + ttlMs),
    );
    return rawToken;
  }

  private async notifyAdminOfReset(user: User) {
    // Un admin sans SMS passe par ADMIN_PASSWORD_FORCE : le lien admin ne le concerne pas.
    if (user.role === UserRole.ADMIN) return;
    const type = ActivityType.PASSWORD_RESET_REQUESTED;
    const since = new Date(Date.now() - RESET_TTL_MS);
    if (await this.activityService.hasSince(type, user.id, since)) return;
    await this.activityService.log({
      type,
      message: `${user.fullName} a oublie son mot de passe.`,
      subjectUserId: user.id,
      subjectLabel: user.fullName,
    });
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

  private maskAccount(user: User) {
    if (user.phone) return `${user.phone.slice(0, 4)}•••${user.phone.slice(-3)}`;
    return this.maskEmail(user.email ?? '');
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
