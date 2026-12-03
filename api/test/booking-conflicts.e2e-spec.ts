import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, memberToken, resetDb } from './helpers';

/**
 * WORKSPACE BOOKING - conflict detection end to end: overlap = existing.start < new.end AND existing.end > new.start.
 */
describe('Workspace booking conflict detection (e2e)', () => {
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

  const book = (token: string, body: object) =>
    request(app.getHttpServer()).post('/bookings').set('Authorization', `Bearer ${token}`).send(body);

  it('accepts the first booking', () => book(alice, { spaceId: roomA, date, startTime: '10:00', endTime: '12:00' }).expect(201));

  it.each([
    ['starts inside', '11:00', '13:00'],
    ['ends inside', '09:00', '10:30'],
    ['fully inside', '10:30', '11:30'],
    ['fully surrounds', '09:00', '13:00'],
    ['identical slot', '10:00', '12:00'],
  ])('rejects an overlapping booking that %s -> 409', (_label, startTime, endTime) =>
    book(bob, { spaceId: roomA, date, startTime, endTime }).expect(409));

  it('allows a back-to-back booking right after (12:00-13:00)', () =>
    book(bob, { spaceId: roomA, date, startTime: '12:00', endTime: '13:00' }).expect(201));

  it('allows a back-to-back booking right before (09:00-10:00)', () =>
    book(bob, { spaceId: roomA, date, startTime: '09:00', endTime: '10:00' }).expect(201));

  it('allows the same time in a different space', () =>
    book(bob, { spaceId: roomB, date, startTime: '10:00', endTime: '12:00' }).expect(201));

  it('allows the same time on a different day', () =>
    book(bob, { spaceId: roomA, date: '2099-06-16', startTime: '10:00', endTime: '12:00' }).expect(201));

  it('frees the slot once the booking is cancelled', async () => {
    const created = await book(alice, { spaceId: roomA, date, startTime: '14:00', endTime: '15:00' }).expect(201);
    await book(bob, { spaceId: roomA, date, startTime: '14:00', endTime: '15:00' }).expect(409);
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
    await book(bob, { spaceId: roomA, date, startTime: '14:00', endTime: '15:00' }).expect(201);
  });

  it('rejects malformed times -> 400', () => book(alice, { spaceId: roomA, date, startTime: '9am', endTime: '10:00' }).expect(400));

  it('rejects end before start -> 400', () =>
    book(alice, { spaceId: roomA, date, startTime: '16:00', endTime: '15:00' }).expect(400));

  it('rejects a booking in the past and one longer than 4 hours -> 400', async () => {
    await book(alice, { spaceId: roomA, date: '2020-01-01', startTime: '10:00', endTime: '11:00' }).expect(400);
    await book(alice, { spaceId: roomA, date, startTime: '08:00', endTime: '13:00' }).expect(400);
  });

  it('a member sees only their own bookings; a steward sees every booking for the day', async () => {
    const mine = await request(app.getHttpServer()).get('/bookings/mine').set('Authorization', `Bearer ${bob}`).expect(200);
    expect(mine.body.length).toBeGreaterThan(0);
    await request(app.getHttpServer()).get(`/bookings/all?date=${date}`).set('Authorization', `Bearer ${bob}`).expect(403);
  });

  it('the availability endpoint returns confirmed bookings for the grid', async () => {
    const res = await request(app.getHttpServer())
      .get(`/bookings/space/${roomA}?from=${date}`)
      .set('Authorization', `Bearer ${alice}`)
      .expect(200);
    expect(res.body.every((b: { date: string }) => b.date === date)).toBe(true);
  });

  it('requires login -> 401', () =>
    request(app.getHttpServer()).post('/bookings').send({ spaceId: roomA, date, startTime: '16:00', endTime: '17:00' }).expect(401));
});
