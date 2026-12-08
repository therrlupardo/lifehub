import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  /** Liveness for the compose healthcheck (`GET /api`). */
  @Get()
  getHealth(): { status: 'ok' } {
    return { status: 'ok' };
  }
}
