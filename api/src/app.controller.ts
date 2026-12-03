import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  /** Friendly landing response, so opening the bare API address doesn't look like an error. */
  @Get()
  root() {
    return {
      name: 'Shiriki API: Community Library of Things (UN SDG 12)',
      status: 'ok',
      endpoints: ['/health', '/items', '/categories', '/spaces', '/impact', '/auth/login'],
      docs: 'https://github.com/Vincealego/shiriki/blob/main/docs/API.md',
    };
  }

  /** Health check - handy for "is the API up?" before a demo. */
  @Get('health')
  health() {
    return { status: 'ok', time: new Date().toISOString() };
  }
}
