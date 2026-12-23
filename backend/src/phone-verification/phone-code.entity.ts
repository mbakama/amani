import { Column, Entity, PrimaryColumn } from 'typeorm';

/** Dernier code envoye a un numero. Le code lui-meme n'est jamais enregistre en clair. */
@Entity('phone_codes')
export class PhoneCode {
  @PrimaryColumn({ type: 'varchar', length: 20 })
  phone: string;

  @Column({ type: 'varchar', length: 64 })
  codeHash: string;

  @Column({ type: 'timestamptz' })
  expiresAt: Date;

  /** Essais faits sur le code actuel. */
  @Column({ type: 'int', default: 0 })
  attempts: number;

  @Column({ type: 'timestamptz' })
  sentAt: Date;

  /** Envois depuis `firstSentAt` (limite par 24 h). */
  @Column({ type: 'int', default: 1 })
  sends: number;

  @Column({ type: 'timestamptz' })
  firstSentAt: Date;
}
