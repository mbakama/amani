import 'reflect-metadata';
import { config } from 'dotenv';
import { DataSource } from 'typeorm';
import { User } from './users/entities/user.entity';
import { Work } from './works/entities/work.entity';
import { Event } from './events/entities/event.entity';
import { ActivityLog } from './activity/entities/activity-log.entity';
import { InitialSchema1791244800000 } from './migrations/1791244800000-initial-schema';
import { PhoneCode } from './phone-verification/phone-code.entity';
import { PhoneVerification1798106400000 } from './migrations/1798106400000-phone-verification';
import { AddUserPhone1798020000000 } from './migrations/1798020000000-add-user-phone';

config();
export default new DataSource({
  type: 'postgres',
  ...(process.env.DATABASE_URL ? { url: process.env.DATABASE_URL } : {
    host: process.env.DATABASE_HOST || 'localhost',
    port: Number(process.env.DATABASE_PORT || '5432'),
    username: process.env.DATABASE_USER,
    password: process.env.DATABASE_PASSWORD,
    database: process.env.DATABASE_NAME,
  }),
  entities: [User, Work, Event, ActivityLog, PhoneCode],
  migrations: [InitialSchema1791244800000, AddUserPhone1798020000000, PhoneVerification1798106400000],
  synchronize: false,
  migrationsRun: false,
});
