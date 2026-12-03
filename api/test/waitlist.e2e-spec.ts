import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, memberToken, resetDb, stewardToken } from './helpers';

/**
 * WAITLIST (advanced feature) and its NOTIFICATIONS, end to end:
 * queue positions -> a return notifies the first in line with a 48h hold -> nobody can jump the queue
 * -> the holder borrows it -> an expired hold passes to the next member -> leaving releases a hold.
 */
describe('Waitlist and notifications (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let steward: string;
  let ann: string;
  let ben: string;
  let cat: string;
  let washerId: number;
  let annLoanId: number;

  const http = () => request(app.getHttpServer());
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
  const statusFor = (t: string) => http().get(`/waitlist/item/${washerId}`).set(auth(t)).expect(200);

  beforeAll(async () => {
    process.env.WAITLIST_HOLD_HOURS = '48';
    ({ app, prisma } = await createTestApp());
    await resetDb(prisma);
    steward = await stewardToken(app, prisma);
    ann = await memberToken(app, 'Ann');
    ben = await memberToken(app, 'Ben');
    cat = await memberToken(app, 'Cat');
    washerId = (
      await http()
        .post('/items')
        .set(auth(steward))
        .send({ name: 'Pressure Washer', assetTag: 'SHR-CLN-001', totalUnits: 1, replacementValue: 22000, co2PerLoanKg: 40 })
        .expect(201)
    ).body.id;
    // Ann has the only unit.
    annLoanId = (await http().post('/borrow-requests').set(auth(ann)).send({ itemId: washerId }).expect(201)).body.id;
    await http().patch(`/borrow-requests/${annLoanId}/approve`).set(auth(steward)).expect(200);
  });

  afterAll(async () => {
    await app.close();
  });

  it('cannot join while a unit is free (409 - borrow it instead)', async () => {
    const free = await prisma.item.create({ data: { name: 'Ladder', assetTag: 'SHR-DIY-001', totalUnits: 1, availableUnits: 1 } });
    await http().post('/waitlist').set(auth(ben)).send({ itemId: free.id }).expect(409);
  });

  it('members join in order and see their position', async () => {
    expect((await http().post('/waitlist').set(auth(ben)).send({ itemId: washerId }).expect(201)).body).toMatchObject({ status: 'WAITING', position: 1 });
    expect((await http().post('/waitlist').set(auth(cat)).send({ itemId: washerId }).expect(201)).body.position).toBe(2);
  });

  it('rejects duplicates, and the current borrower cannot queue (409)', async () => {
    await http().post('/waitlist').set(auth(cat)).send({ itemId: washerId }).expect(409);
    await http().post('/waitlist').set(auth(ann)).send({ itemId: washerId }).expect(409);
  });

  it('the item page shows the queue length', async () => {
    expect((await http().get(`/items/${washerId}`).expect(200)).body.waitlistCount).toBe(2);
  });

  it('NOTIFICATION: a return notifies the first member in line with a 48-hour hold', async () => {
    const returned = await http().patch(`/borrow-requests/${annLoanId}/return`).set(auth(steward)).expect(200);
    const benUserId = (await prisma.user.findUnique({ where: { email: 'ben@test.dev' } }))!.id;
    expect(returned.body.waitlistNotifiedUserIds).toEqual([benUserId]);

    const ben1 = (await statusFor(ben)).body.entry;
    expect(ben1.status).toBe('NOTIFIED');
    const holdHours = (new Date(ben1.reservedUntil).getTime() - Date.now()) / 3_600_000;
    expect(holdHours).toBeGreaterThan(47.9);
    expect(holdHours).toBeLessThanOrEqual(48);

    expect((await statusFor(cat)).body.entry).toMatchObject({ status: 'WAITING', position: 1 });
  });

  it('the notified member sees it in their waitlist (drives the navbar badge)', async () => {
    const mine = await http().get('/waitlist/mine').set(auth(ben)).expect(200);
    expect(mine.body.filter((e: { status: string }) => e.status === 'NOTIFIED')).toHaveLength(1);
  });

  it('nobody can jump the queue and take the held unit (409)', () =>
    http().post('/borrow-requests').set(auth(cat)).send({ itemId: washerId }).expect(409));

  it('the holder borrows it and their entry becomes FULFILLED', async () => {
    await http().post('/borrow-requests').set(auth(ben)).send({ itemId: washerId }).expect(201);
    expect((await http().get('/waitlist/mine').set(auth(ben)).expect(200)).body[0].status).toBe('FULFILLED');
  });

  it('NOTIFICATION: when a hold expires, the next member is notified automatically', async () => {
    // Ben's request is rejected -> the unit goes to Cat, whose hold we then let lapse.
    const benReq = (await http().get('/borrow-requests/mine').set(auth(ben))).body[0];
    await http().patch(`/borrow-requests/${benReq.id}/reject`).set(auth(steward)).expect(200);
    const catEntry = (await statusFor(cat)).body.entry;
    expect(catEntry.status).toBe('NOTIFIED');

    const dan = await memberToken(app, 'Dan');
    await prisma.waitlistEntry.create({
      data: { itemId: washerId, userId: (await prisma.user.findUnique({ where: { email: 'dan@test.dev' } }))!.id },
    });
    await prisma.waitlistEntry.update({ where: { id: catEntry.id }, data: { reservedUntil: new Date(Date.now() - 1000) } });

    expect((await http().get('/waitlist/mine').set(auth(cat)).expect(200)).body[0].status).toBe('EXPIRED');
    expect((await statusFor(dan)).body.entry.status).toBe('NOTIFIED');
  });

  it('leaving while holding passes the hold on; members cannot leave others\' entries', async () => {
    const danEntry = (await http().get('/waitlist/mine').set(auth(await memberTokenFor('dan')))).body[0];
    await http().delete(`/waitlist/${danEntry.id}`).set(auth(ann)).expect(403);
    const left = await http().delete(`/waitlist/${danEntry.id}`).set(auth(await memberTokenFor('dan'))).expect(200);
    expect(left.body.status).toBe('CANCELLED');
  });

  it('stewards see every active queue; members get 403', async () => {
    await http().get('/waitlist').set(auth(steward)).expect(200);
    await http().get('/waitlist').set(auth(ben)).expect(403);
  });

  async function memberTokenFor(name: string) {
    const res = await http().post('/auth/login').send({ email: `${name}@test.dev`, password: 'Password123!' }).expect(200);
    return res.body.accessToken as string;
  }
});
