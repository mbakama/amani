import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersModule } from './users/users.module';
import { WorksModule } from './works/works.module';
import { EventsModule } from './events/events.module';
import { AuthModule } from './auth/auth.module';
import { ActivityModule } from './activity/activity.module';
import { databaseSynchronize, getJwtSecret, corsOrigins } from './config/security';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: env => {
      getJwtSecret(new ConfigService(env));
      corsOrigins(env);
      return env;
    } }),
    TypeOrmModule.forRoot({
      type: 'postgres',
      ...(process.env.DATABASE_URL
        ? { url: process.env.DATABASE_URL }
        : {
            host: process.env.DATABASE_HOST || 'localhost',
            port: parseInt(process.env.DATABASE_PORT || '5432', 10),
            username: process.env.DATABASE_USER,
            password: process.env.DATABASE_PASSWORD,
            database: process.env.DATABASE_NAME,
          }),
      autoLoadEntities: true,
      synchronize: databaseSynchronize(process.env),
      migrationsRun: false,
    }),
    UsersModule,
    WorksModule,
    EventsModule,
    AuthModule,
    ActivityModule,
  ],
})
export class AppModule {}
