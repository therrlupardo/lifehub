import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { Public } from './auth/public.decorator';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  // Unauthenticated liveness placeholder (later: a real /api/health for the
  // container healthcheck). All other routes are guarded by default.
  @Public()
  @Get()
  getData() {
    return this.appService.getData();
  }
}
