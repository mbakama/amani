import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User, UserRole, VerificationStatus } from './entities/user.entity';
import { ModerationStatus } from '../works/entities/work.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { normalizePhone, requirePhone } from './phone';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { PhoneVerificationService } from '../phone-verification/phone-verification.service';
import { ActivityService } from '../activity/activity.service';
import { ActivityType } from '../activity/entities/activity-log.entity';

export type PublicUser = Omit<
  User,
  'passwordHash' | 'passwordResetToken' | 'passwordResetExpires' | 'googleId'
>;

/** Seuls champs visibles sans compte : ni telephone, ni email, ni reference communautaire, ni secrets. */
export function toArtistCard(user: User) {
  return {
    id: user.id,
    fullName: user.fullName,
    role: user.role,
    city: user.city,
    discipline: user.discipline,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
    verificationStatus: user.verificationStatus,
    createdAt: user.createdAt,
  };
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private usersRepo: Repository<User>,
    private activityService: ActivityService,
    private phoneVerification: PhoneVerificationService,
  ) {}

  async sendRegistrationCode(input: string) {
    const phone = requirePhone(input);
    if (await this.findByPhone(phone)) {
      throw new ConflictException('Un compte existe deja avec ce numero');
    }
    return this.phoneVerification.sendCode(phone);
  }

  async sendPhoneChangeCode(userId: string, input: string) {
    const phone = requirePhone(input);
    const owner = await this.findByPhone(phone);
    if (owner?.id === userId) return { required: false as const };
    if (owner) throw new ConflictException('Un compte existe deja avec ce numero');
    return this.phoneVerification.sendCode(phone);
  }

  async create(dto: CreateUserDto): Promise<PublicUser> {
    const phone = requirePhone(dto.phone);
    if (await this.findByPhone(phone)) {
      throw new ConflictException('Un compte existe deja avec ce numero');
    }
    if (dto.email && (await this.findByEmail(dto.email))) {
      throw new ConflictException('Un compte existe deja avec cet email');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    // En dernier : une autre erreur du formulaire ne doit pas user le code.
    const verified = this.phoneVerification.enabled;
    if (verified) await this.phoneVerification.consumeCode(phone, dto.code);
    const role = dto.role === 'artist' ? UserRole.ARTIST : UserRole.VISITOR;

    const user = this.usersRepo.create({
      phone,
      phoneVerifiedAt: verified ? new Date() : null,
      email: dto.email || null,
      fullName: dto.fullName,
      city: dto.city,
      discipline: dto.discipline,
      verificationReference: dto.verificationReference,
      passwordHash,
      role,
      verificationStatus:
        role === UserRole.ARTIST ? VerificationStatus.PENDING : VerificationStatus.VERIFIED,
    });
    const saved = await this.usersRepo.save(user);

    if (role === UserRole.ARTIST) {
      await this.activityService.log({
        type: ActivityType.ARTIST_REGISTERED,
        message: `Nouvelle demande soumise par ${saved.fullName}.`,
        actorId: saved.id,
        actorLabel: saved.fullName,
        subjectUserId: saved.id,
        subjectLabel: saved.fullName,
        meta: { phone: saved.phone, discipline: saved.discipline ?? null },
      });
    }

    return this.toPublic(saved);
  }

  /** Numero de telephone, ou email pour les comptes qui en ont un. */
  async findByIdentifier(identifier: string): Promise<User | null> {
    const value = identifier.trim();
    if (value.includes('@')) return this.findByEmail(value);
    const phone = normalizePhone(value);
    return phone ? this.findByPhone(phone) : null;
  }

  findByPhone(phone: string) {
    // passwordHash est en select:false : sans addSelect, la connexion par numero echoue.
    return this.usersRepo.createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.phone = :phone', { phone }).getOne();
  }

  findByEmail(email: string) {
    return this.usersRepo.createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email }).getOne();
  }

  findByGoogleId(googleId: string) {
    return this.usersRepo.findOne({ where: { googleId } });
  }

  async findOrCreateFromGoogle(profile: {
    googleId: string;
    email: string;
    fullName: string;
    avatarUrl?: string;
  }): Promise<User> {
    let user = await this.findByGoogleId(profile.googleId);
    if (user) return user;

    user = await this.findByEmail(profile.email);
    if (user) {
      user.googleId = profile.googleId;
      if (!user.avatarUrl && profile.avatarUrl) user.avatarUrl = profile.avatarUrl;
      return this.usersRepo.save(user);
    }

    const created = this.usersRepo.create({
      email: profile.email,
      fullName: profile.fullName,
      googleId: profile.googleId,
      avatarUrl: profile.avatarUrl ?? null,
      passwordHash: null,
      role: UserRole.VISITOR,
      verificationStatus: VerificationStatus.VERIFIED,
    });
    return this.usersRepo.save(created);
  }

  async findOne(id: string): Promise<User | null> {
    return this.usersRepo.findOne({ where: { id }, relations: ['works'] });
  }

  /** Profil visible par tous : oeuvres publiees uniquement. */
  async getPublicProfile(id: string) {
    const user = await this.findOne(id);
    if (!user) throw new NotFoundException('Utilisateur introuvable');
    return {
      ...toArtistCard(user),
      works: user.works.filter((w) => w.moderationStatus === ModerationStatus.PUBLISHED),
    };
  }

  /** Profil complet, reserve a son proprietaire. */
  async getOwnProfile(id: string): Promise<PublicUser> {
    const user = await this.findOne(id);
    if (!user) throw new NotFoundException('Utilisateur introuvable');
    return this.toPublic(user);
  }

  async updateProfile(id: string, dto: UpdateProfileDto): Promise<PublicUser> {
    const user = await this.usersRepo.findOne({ where: { id } });
    if (!user) throw new NotFoundException('Utilisateur introuvable');

    let phoneToVerify: string | null = null;
    if (dto.phone !== undefined) {
      const phone = dto.phone.trim() ? requirePhone(dto.phone) : null;
      if (!phone && user.phone) {
        throw new BadRequestException('Le numero sert a te connecter : remplace-le, sans le vider.');
      }
      if (phone && phone !== user.phone && (await this.findByPhone(phone))) {
        throw new ConflictException('Un compte existe deja avec ce numero');
      }
      if (phone !== user.phone) {
        user.phoneVerifiedAt = null;
        phoneToVerify = phone;
      }
      user.phone = phone;
    }

    if (dto.email !== undefined) {
      const email = dto.email || null;
      if (email && email !== user.email && (await this.findByEmail(email))) {
        throw new ConflictException('Un compte existe deja avec cet email');
      }
      user.email = email;
    }

    if (!user.phone && !user.email) {
      throw new BadRequestException('Garde au moins un numero de telephone ou un email.');
    }

    if (dto.fullName !== undefined) user.fullName = dto.fullName.trim();
    if (dto.city !== undefined) user.city = dto.city.trim() || null;
    if (dto.bio !== undefined) user.bio = dto.bio.trim() || null;
    if (dto.avatarUrl !== undefined) {
      user.avatarUrl = dto.avatarUrl.trim() || null;
    }
    if (dto.password) {
      if (Buffer.byteLength(dto.password, 'utf8') > 72) throw new BadRequestException('Mot de passe trop long');
      user.passwordHash = await bcrypt.hash(dto.password, 10);
      user.passwordResetToken = null;
      user.passwordResetExpires = null;
    }

    // En dernier, comme a l'inscription : une autre erreur ne doit pas user le code.
    if (phoneToVerify && this.phoneVerification.enabled) {
      await this.phoneVerification.consumeCode(phoneToVerify, dto.code);
      user.phoneVerifiedAt = new Date();
    }

    const saved = await this.usersRepo.save(user);
    return this.toPublic(saved);
  }

  async findPendingArtists() {
    return this.findAdminArtists(VerificationStatus.PENDING);
  }

  async findAdminArtists(status?: VerificationStatus) {
    const users = await this.usersRepo.find({
      where: {
        role: UserRole.ARTIST,
        ...(status ? { verificationStatus: status } : {}),
      },
      order: { createdAt: 'DESC' },
    });
    return users.map((u) => this.toPublic(u));
  }

  async setVerificationStatus(id: string, status: VerificationStatus, actorId?: string) {
    const user = await this.usersRepo.findOne({ where: { id } });
    if (!user) throw new NotFoundException('Utilisateur introuvable');
    if (user.role !== UserRole.ARTIST) {
      throw new BadRequestException('Seuls les comptes artistes peuvent etre verifies');
    }

    const previous = user.verificationStatus;
    if (previous === status) return this.toPublic(user);

    // Pas de retour en "pending" : une fois traite, on valide, refuse ou bloque.
    const allowed: Record<VerificationStatus, VerificationStatus[]> = {
      [VerificationStatus.PENDING]: [VerificationStatus.VERIFIED, VerificationStatus.REJECTED],
      [VerificationStatus.VERIFIED]: [VerificationStatus.BLOCKED],
      [VerificationStatus.REJECTED]: [VerificationStatus.VERIFIED],
      [VerificationStatus.BLOCKED]: [VerificationStatus.VERIFIED],
    };

    if (!allowed[previous]?.includes(status)) {
      throw new BadRequestException(
        `Transition impossible de « ${previous} » vers « ${status} ».`,
      );
    }

    user.verificationStatus = status;
    const saved = await this.usersRepo.save(user);

    let type = ActivityType.ARTIST_VERIFIED;
    let message = `${saved.fullName} a ete valide.`;
    if (status === VerificationStatus.REJECTED) {
      type = ActivityType.ARTIST_REJECTED;
      message = `${saved.fullName} a ete refuse.`;
    } else if (status === VerificationStatus.BLOCKED) {
      type = ActivityType.ARTIST_BLOCKED;
      message = `${saved.fullName} a ete bloque.`;
    } else if (previous === VerificationStatus.BLOCKED && status === VerificationStatus.VERIFIED) {
      type = ActivityType.ARTIST_UNBLOCKED;
      message = `${saved.fullName} a ete debloque.`;
    }

    await this.activityService.log({
      type,
      message,
      actorId: actorId ?? null,
      subjectUserId: saved.id,
      subjectLabel: saved.fullName,
      meta: { from: previous, to: status },
    });

    return this.toPublic(saved);
  }

  /**
   * Cree l'admin au premier demarrage. Un admin existant garde son profil et son mot de passe
   * (sauf resetPassword) ; seul un numero manquant est ajoute. Un compte ordinaire n'est jamais
   * promu : le numero peut ne pas etre verifie, son titulaire peut ne pas etre l'admin.
   */
  async ensureBootstrapAdmin(
    ids: { phone?: string; email?: string },
    password: string,
    fullName = 'Administrateur Amani',
    resetPassword = false,
  ): Promise<PublicUser> {
    const phone = ids.phone ? requirePhone(ids.phone) : null;
    const email = ids.email || null;
    const byPhone = phone ? await this.findByPhone(phone) : null;
    const byEmail = email ? await this.findByEmail(email) : null;
    if (byPhone && byEmail && byPhone.id !== byEmail.id) {
      throw new ConflictException('ADMIN_PHONE et ADMIN_EMAIL appartiennent a deux comptes differents.');
    }

    const existing = byEmail ?? byPhone;
    if (existing) {
      if (existing.role !== UserRole.ADMIN) {
        throw new ConflictException('ADMIN_PHONE ou ADMIN_EMAIL appartient a un compte non admin.');
      }
      const addPhone = Boolean(phone && !existing.phone);
      if (!addPhone && !resetPassword) return this.toPublic(existing);
      if (addPhone) existing.phone = phone;
      if (resetPassword) existing.passwordHash = await bcrypt.hash(password, 10);
      return this.toPublic(await this.usersRepo.save(existing));
    }

    const admin = this.usersRepo.create({
      phone,
      email,
      fullName,
      passwordHash: await bcrypt.hash(password, 10),
      role: UserRole.ADMIN,
      verificationStatus: VerificationStatus.VERIFIED,
      googleId: null,
    });
    return this.toPublic(await this.usersRepo.save(admin));
  }

  findArtists(city?: string) {
    return this.usersRepo.find({
      where: {
        role: UserRole.ARTIST,
        verificationStatus: VerificationStatus.VERIFIED,
        ...(city ? { city } : {}),
      },
    }).then((users) => users.map(toArtistCard));
  }

  toPublic(user: User): PublicUser {
    const {
      passwordHash: _ph,
      passwordResetToken: _rt,
      passwordResetExpires: _re,
      googleId: _g,
      ...safe
    } = user;
    return safe;
  }

  async setPasswordResetToken(userId: string, tokenHash: string, expires: Date) {
    await this.usersRepo.update(userId, {
      passwordResetToken: tokenHash,
      passwordResetExpires: expires,
    });
  }

  async clearPasswordReset(userId: string) {
    await this.usersRepo.update(userId, {
      passwordResetToken: null,
      passwordResetExpires: null,
    });
  }

  async findByValidPasswordResetToken(tokenHash: string): Promise<User | null> {
    const user = await this.usersRepo.createQueryBuilder('user')
      .addSelect(['user.passwordResetToken', 'user.passwordResetExpires'])
      .where('user.passwordResetToken = :tokenHash', { tokenHash }).getOne();
    if (!user?.passwordResetExpires) return null;
    if (user.passwordResetExpires.getTime() < Date.now()) return null;
    return user;
  }

  async updatePassword(userId: string, password: string) {
    const passwordHash = await bcrypt.hash(password, 10);
    await this.usersRepo.update(userId, {
      passwordHash,
      passwordResetToken: null,
      passwordResetExpires: null,
    });
  }

  async consumePasswordResetToken(userId: string, tokenHash: string, password: string) {
    const passwordHash = await bcrypt.hash(password, 10);
    const result = await this.usersRepo.update({
      id: userId,
      passwordResetToken: tokenHash,
      passwordResetExpires: MoreThan(new Date()),
    }, { passwordHash, passwordResetToken: null, passwordResetExpires: null });
    if (result.affected !== 1) throw new BadRequestException('Lien expire ou deja utilise.');
  }
}
