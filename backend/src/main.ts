import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import { AppModule } from './app.module';
import { corsOrigins } from './config/security';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.enableCors({
    origin: corsOrigins(process.env),
    credentials: false,
  });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  // Stockage local temporaire (avant Cloudflare R2)
  const uploadsDir = join(process.cwd(), 'uploads');
  if (!existsSync(uploadsDir)) mkdirSync(uploadsDir, { recursive: true });
  // Les fichiers sont servis par UploadsController apres controle de moderation.

  const port = process.env.PORT || 3001;
  await app.listen(port, '0.0.0.0');
  console.log(`Amani API demarree sur le port ${port} (0.0.0.0)`);
}
bootstrap();
