import { Module } from '@nestjs/common';
import { DatabaseModule } from '@lifehub/database';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { UserModule } from './user/user.module';
import { GoalsModule } from './goals/goals.module';
import { ClimbingModule } from './climbing/climbing.module';

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    UserModule,
    GoalsModule,
    ClimbingModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
