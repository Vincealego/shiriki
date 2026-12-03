import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, memberToken, resetDb } from './helpers';

describe('Space booking conflicts (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let alice: string;
  let bob: string;
  let roomA: number;
  let roomB: number;
  const date = '2099-06-15';

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    await resetDb(prisma);
    alice = await memberToken(app, 'Alice');
    bob = await memberToken(app, 'Bob');
    roomA = (await prisma.space.create({ data: { name: 'Room A' } })).id;
    roomB = (await prisma.space.create({ data: { name: 'Room B' } })).id;
  });

  afterAll(async () => {
    await app.close();
  });

  const item = (token: string, body: object) =>
    request(app.getHttpServer()).post('/bookings').set('Authorization', `Bearer ${token}`).send(body);

  it('accepts the first booking', () => item(alice, { spaceId: roomA, date, startTime: '10:00', endTime: '12:00' }).expect(201));

  it.each([
    ['starts inside', '11:00', '13:00'],
    ['ends inside', '09:00', '10:30'],
    ['fully inside', '10:30', '11:30'],
    ['fully surrounds', '09:00', '13:00'],
    ['identical slot', '10:00', '12:00'],
  ])('rejects an overlapping booking that %s -> 409', (_label, startTime, endTime) =>
    item(bob, { spaceId: roomA, date, startTime, endTime }).expect(409));

  it('allows a back-to-back booking right after (12:00-13:00)', () =>
    item(bob, { spaceId: roomA, date, startTime: '12:00', endTime: '13:00' }).expect(201));

  it('allows a back-to-back booking right before (09:00-10:00)', () =>
    item(bob, { spaceId: roomA, date, startTime: '09:00', endTime: '10:00' }).expect(201));

  it('allows the same time in a different space', () =>
    item(bob, { spaceId: roomB, date, startTime: '10:00', endTime: '12:00' }).expect(201));

  it('allows the same time on a different day', () =>
    item(bob, { spaceId: roomA, date: '2099-06-16', startTime: '10:00', endTime: '12:00' }).expect(201));

  it('frees the slot once the booking is cancelled', async () => {
    const created = await item(alice, { spaceId: roomA, date, startTime: '14:00', endTime: '15:00' }).expect(201);
    await item(bob, { spaceId: roomA, date, startTime: '14:00', endTime: '15:00' }).expect(409);
    // Bob can't cancel Alice's booking...
    await request(app.getHttpServer())
      .patch(`/bookings/${created.body.id}/cancel`)
      .set('Authorization', `Bearer ${bob}`)
      .expect(403);
    // ...but Alice can, and then the slot is free.
    await request(app.getHttpServer())
      .patch(`/bookings/${created.body.id}/cancel`)
      .set('Authorization', `Bearer ${alice}`)
      .expect(200);
    await item(bob, { spaceId: roomA, date, startTime: '14:00', endTime: '15:00' }).expect(201);
  });

  it('rejects malformed times -> 400', () => item(alice, { spaceId: roomA, date, startTime: '9am', endTime: '10:00' }).expect(400));

  it('rejects end before start -> 400', () =>
    item(alice, { spaceId: roomA, date, startTime: '16:00', endTime: '15:00' }).expect(400));

  it('requires login -> 401', () =>
    request(app.getHttpServer()).post('/bookings').send({ spaceId: roomA, date, startTime: '16:00', endTime: '17:00' }).expect(401));
});
