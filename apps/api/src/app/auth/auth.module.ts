import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { UserModule } from '../user/user.module';
import { AuthController } from './auth.controller';
import { AuthGuard } from './auth.guard';
import { AuthService } from './auth.service';
import { loginThrottlerModule } from './login-throttle';

@Module({
  imports: [
    UserModule,
    loginThrottlerModule(),
    // Async factory so env (loaded by dotenv in main.ts) is read at init time.
    JwtModule.registerAsync({
      useFactory: () => ({
        secret: process.env['AUTH_SECRET'] ?? 'dev-insecure-secret-change-me',
        signOptions: { expiresIn: '30d' },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, { provide: APP_GUARD, useClass: AuthGuard }],
})
export class AuthModule {}
