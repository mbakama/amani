import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as crypto from 'crypto';
import { getJwtSecret } from '../config/security';
import { PhoneCode } from './phone-code.entity';
import { SMS_SENDER, SmsSender, exposesCode } from './sms-sender';

export const CODE_TTL_SECONDS = 10 * 60;
export const RESEND_SECONDS = 60;
export const MAX_ATTEMPTS = 5;
export const MAX_SENDS_PER_DAY = 5;

/**
 * Codes envoyes par SMS. Les numeros recus ici sont deja normalises (E.164).
 * Les limites sont appliquees par des requetes SQL uniques : elles tiennent aussi
 * face a des appels simultanes ou plusieurs instances de l'API.
 */
@Injectable()
export class PhoneVerificationService {
  private readonly logger = new Logger(PhoneVerificationService.name);
  private readonly exposeCode: boolean;

  constructor(
    @InjectRepository(PhoneCode) private codes: Repository<PhoneCode>,
    @Inject(SMS_SENDER) private sender: SmsSender | null,
    private config: ConfigService,
  ) {
    this.exposeCode = exposesCode(config); // reglage dangereux : l'API ne demarre pas
  }

  get enabled() {
    return this.sender !== null;
  }

  async sendCode(phone: string) {
    if (!this.sender) return { required: false as const };

    await this.codes.query(
      `DELETE FROM "phone_codes" WHERE "firstSentAt" < now() - interval '24 hours' AND "expiresAt" < now()`,
    );
    const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
    const codeHash = this.hash(phone, code);
    const reserved: unknown[] = await this.codes.query(
      `INSERT INTO "phone_codes" AS c ("phone", "codeHash", "expiresAt", "attempts", "sentAt", "sends", "firstSentAt")
       VALUES ($1, $2, now() + $3 * interval '1 second', 0, now(), 1, now())
       ON CONFLICT ("phone") DO UPDATE SET
         "codeHash" = EXCLUDED."codeHash", "expiresAt" = EXCLUDED."expiresAt",
         "attempts" = 0, "sentAt" = now(), "sends" = c."sends" + 1
       WHERE c."sentAt" <= now() - $4 * interval '1 second' AND c."sends" < $5
       RETURNING "phone"`,
      [phone, codeHash, CODE_TTL_SECONDS, RESEND_SECONDS, MAX_SENDS_PER_DAY],
    );
    if (!reserved.length) await this.refuseSend(phone);

    try {
      await this.sender.send(
        phone,
        `Amani : ton code est ${code}. Il expire dans ${CODE_TTL_SECONDS / 60} minutes. Ne le donne a personne.`,
      );
    } catch (error) {
      // Rien n'est parti : l'envoi ne compte pas et peut etre retente tout de suite.
      await this.codes.query(
        `UPDATE "phone_codes" SET "expiresAt" = now(), "sends" = "sends" - 1,
           "sentAt" = now() - $3 * interval '1 second'
         WHERE "phone" = $1 AND "codeHash" = $2`,
        [phone, codeHash, RESEND_SECONDS],
      );
      this.logger.error(`Envoi du code impossible : ${error instanceof Error ? error.message : error}`);
      throw new ServiceUnavailableException("Le code n'a pas pu etre envoye. Reessaie dans un instant.");
    }
    return {
      required: true as const,
      phone,
      expiresInSeconds: CODE_TTL_SECONDS,
      resendInSeconds: RESEND_SECONDS,
      ...(this.exposeCode ? { code } : {}),
    };
  }

  /** Accepte le code une seule fois. Chaque appel compte comme un essai, meme en parallele. */
  async consumeCode(phone: string, code: string | undefined) {
    if (!code) throw new BadRequestException('Entre le code recu par SMS.');
    const [rows]: [{ codeHash: string; attempts: number }[], number] = await this.codes.query(
      `UPDATE "phone_codes" SET "attempts" = "attempts" + 1
       WHERE "phone" = $1 AND "expiresAt" > now() AND "attempts" < $2
       RETURNING "codeHash", "attempts"`,
      [phone, MAX_ATTEMPTS],
    );
    const current = rows[0];
    if (!current) throw new BadRequestException('Code expire ou trop d\'essais. Demande un nouveau code.');

    const hash = this.hash(phone, code);
    if (!crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(current.codeHash))) {
      const left = MAX_ATTEMPTS - current.attempts;
      throw new BadRequestException(
        left > 0
          ? `Code incorrect. Essais restants : ${left}.`
          : 'Code incorrect. Demande un nouveau code.',
      );
    }
    // La ligne reste, pour que la limite d'envois par 24 h continue de compter.
    const used = await this.codes
      .createQueryBuilder()
      .update()
      .set({ expiresAt: () => 'now()', codeHash: '' })
      .where('phone = :phone AND "codeHash" = :hash', { phone, hash })
      .execute();
    if (used.affected !== 1) throw new BadRequestException('Code deja utilise. Demande un nouveau code.');
  }

  private async refuseSend(phone: string): Promise<never> {
    const [row]: { sends: number; wait: number }[] = await this.codes.query(
      `SELECT "sends", ceil($2 - extract(epoch FROM now() - "sentAt"))::int AS "wait"
       FROM "phone_codes" WHERE "phone" = $1`,
      [phone, RESEND_SECONDS],
    );
    throw new HttpException(
      row?.sends >= MAX_SENDS_PER_DAY
        ? 'Trop de codes demandes pour ce numero. Reessaie demain.'
        : `Attends ${Math.max(1, row?.wait ?? 1)} secondes avant de demander un nouveau code.`,
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  /** HMAC : un code a 6 chiffres simplement hache se retrouverait en un instant si la base fuit. */
  private hash(phone: string, code: string) {
    return crypto
      .createHmac('sha256', getJwtSecret(this.config))
      .update(`amani-phone-code:${phone}:${code}`)
      .digest('hex');
  }
}
