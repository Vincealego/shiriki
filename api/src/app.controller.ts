import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  /** Health check - used by Render and handy for "is the API up?" during the demo. */
  @Get('health')
  health() {
    return { status: 'ok', time: new Date().toISOString() };
  }
}
