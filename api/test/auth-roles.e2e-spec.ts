import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, stewardToken, memberToken, resetDb } from './helpers';

/**
 * Role checks through the FULL request chain (routing -> JwtAuthGuard -> RolesGuard -> ValidationPipe).
 * A unit test of ItemsService could never catch a missing @UseGuards on the controller - these can.
 */
describe('Auth & role checks (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let steward: string;
  let member: string;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    await resetDb(prisma);
    steward = await stewardToken(app, prisma);
    member = await memberToken(app, 'Pat');
  });

  afterAll(async () => {
    await app.close();
  });

  const validItem = { name: 'Test Drill', brand: 'Tester', assetTag: 'SHR-TST-001', totalUnits: 2, replacementValue: 10000, co2PerLoanKg: 20 };

  describe('auth', () => {
    it('registers new users as MEMBER even if they try to send a role', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/register')
        .send({ name: 'Sneaky', email: 'sneaky@test.dev', password: 'Password123!', role: 'STEWARD' })
        .expect(400); // forbidNonWhitelisted rejects the unknown "role" field outright
      expect(res.body.message.join(' ')).toMatch(/role should not exist/);
    });

    it('never returns the password hash', async () => {
      const res = await request(app.getHttpServer()).get('/auth/me').set('Authorization', `Bearer ${member}`).expect(200);
      expect(res.body.role).toBe('MEMBER');
      expect(res.body.password).toBeUndefined();
    });

    it('rejects a wrong password with 401', () =>
      request(app.getHttpServer()).post('/auth/login').send({ email: 'pat@test.dev', password: 'nope-nope' }).expect(401));

    it('rejects a duplicate email with 409', () =>
      request(app.getHttpServer())
        .post('/auth/register')
        .send({ name: 'Pat2', email: 'pat@test.dev', password: 'Password123!' })
        .expect(409));

    it('rejects a tampered token with 401', () =>
      request(app.getHttpServer()).get('/auth/me').set('Authorization', `Bearer ${member}x`).expect(401));
  });

  describe('steward-only routes', () => {
    it('/items (POST) rejects without a token -> 401', () =>
      request(app.getHttpServer()).post('/items').send(validItem).expect(401));

    it('/items (POST) rejects without steward role -> 403', () =>
      request(app.getHttpServer()).post('/items').set('Authorization', `Bearer ${member}`).send(validItem).expect(403));

    it('/items (POST) succeeds for a steward -> 201', async () => {
      const res = await request(app.getHttpServer())
        .post('/items')
        .set('Authorization', `Bearer ${steward}`)
        .send(validItem)
        .expect(201);
      expect(res.body).toMatchObject({ name: 'Test Drill', totalUnits: 2, availableUnits: 2 });
    });

    it('/items (POST) validates the body -> 400', () =>
      request(app.getHttpServer())
        .post('/items')
        .set('Authorization', `Bearer ${steward}`)
        .send({ name: '', assetTag: 'not-a-tag', co2PerLoanKg: -5 })
        .expect(400));

    it('/items/:id (DELETE) is forbidden for members', () =>
      request(app.getHttpServer()).delete('/items/1').set('Authorization', `Bearer ${member}`).expect(403));

    it.each([
      ['get', '/borrow-requests'],
      ['patch', '/borrow-requests/1/approve'],
      ['patch', '/borrow-requests/1/return'],
      ['get', '/bookings/all'],
      ['get', '/waitlist'],
      ['post', '/spaces'],
      ['post', '/categories'],
    ] as const)('%s %s is forbidden for members', (method, url) =>
      request(app.getHttpServer())[method](url).set('Authorization', `Bearer ${member}`).send({}).expect(403));
  });

  describe('public routes', () => {
    it('anyone can see community impact; personal impact needs login', async () => {
      await request(app.getHttpServer()).get('/impact').expect(200);
      await request(app.getHttpServer()).get('/impact/me').expect(401);
    });

    it('anyone can browse and search the catalog', async () => {
      const res = await request(app.getHttpServer()).get('/items?search=drill').expect(200);
      expect(res.body.meta.total).toBe(1);
      expect(res.body.data[0].name).toBe('Test Drill');
    });
  });
});
