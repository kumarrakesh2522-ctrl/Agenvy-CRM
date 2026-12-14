import 'reflect-metadata';
import { Module, ValidationPipe } from '@nestjs/common';
import { APP_GUARD, NestFactory } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { NestExpressApplication } from '@nestjs/platform-express';
import { ThrottlerModule } from '@nestjs/throttler';
import helmet from 'helmet';
import { join } from 'path';
import { AuthController } from './auth';
import { AuthGuard, Db } from './core';
import { LeadsController } from './leads';

const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 32) throw new Error('JWT_SECRET must be 32+ characters');

@Module({
  imports: [JwtModule.register({ secret, signOptions: { expiresIn: '15m' } }), ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }])],
  controllers: [AuthController, LeadsController],
  providers: [Db, { provide: APP_GUARD, useClass: AuthGuard }],
})
class AppModule {}

(async () => {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: ['error', 'warn'] });
  app.enableCors({ origin: true, credentials: true });
  app.use(helmet({
    contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
    crossOriginOpenerPolicy: false,
    originAgentCluster: false,
  }));
  app.useStaticAssets(join(__dirname, '..', 'public'));
  app.useStaticAssets(join(__dirname, '..', 'public'), { prefix: '/agenvy' });
  app.useStaticAssets(join(__dirname, '..', 'public'), { prefix: '/agenvy/login' });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }));
  await app.listen(process.env.PORT ?? 3000, '0.0.0.0');
})();
