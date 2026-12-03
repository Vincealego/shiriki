import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, memberToken, resetDb, stewardToken } from './helpers';

/**
 * BORROWING (BorrowRequest lifecycle), end to end through real HTTP + a real test database:
 * request -> approve (due date, unit taken) -> return (backend late fee, unit freed),
 * plus every rule that protects stock and fees.
 */
describe('Borrowing: BorrowRequest lifecycle (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let steward: string;
  let ann: string;
  let ben: string;
  let drillId: number;

  const http = () => request(app.getHttpServer());
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

  beforeAll(async () => {
    process.env.FINE_PER_DAY = '50';
    process.env.LOAN_DAYS = '7';
    ({ app, prisma } = await createTestApp());
    await resetDb(prisma);
    steward = await stewardToken(app, prisma);
    ann = await memberToken(app, 'Ann');
    ben = await memberToken(app, 'Ben');
    drillId = (
      await http()
        .post('/items')
        .set(auth(steward))
        .send({ name: 'Cordless Drill', assetTag: 'SHR-PWR-001', totalUnits: 1, replacementValue: 12000, co2PerLoanKg: 25 })
        .expect(201)
    ).body.id;
  });

  afterAll(async () => {
    await app.close();
  });

  let annLoanId: number;

  it('a member can request an available item (status REQUESTED)', async () => {
    const res = await http().post('/borrow-requests').set(auth(ann)).send({ itemId: drillId }).expect(201);
    expect(res.body.status).toBe('REQUESTED');
    annLoanId = res.body.id;
  });

  it('rejects a duplicate active request for the same item (409)', () =>
    http().post('/borrow-requests').set(auth(ann)).send({ itemId: drillId }).expect(409));

  it('requires login (401) and a valid body (400)', async () => {
    await http().post('/borrow-requests').send({ itemId: drillId }).expect(401);
    await http().post('/borrow-requests').set(auth(ann)).send({ itemId: 'abc' }).expect(400);
  });

  it('only a steward can approve (member gets 403)', () =>
    http().patch(`/borrow-requests/${annLoanId}/approve`).set(auth(ann)).expect(403));

  it('approval sets a 7-day due date and takes the unit off the shelf', async () => {
    const before = Date.now();
    const res = await http().patch(`/borrow-requests/${annLoanId}/approve`).set(auth(steward)).expect(200);
    expect(res.body.status).toBe('APPROVED');
    const dueInDays = (new Date(res.body.dueDate).getTime() - before) / 86_400_000;
    expect(dueInDays).toBeGreaterThan(6.9);
    expect(dueInDays).toBeLessThan(7.1);
    const item = await http().get(`/items/${drillId}`).expect(200);
    expect(item.body.availableUnits).toBe(0);
  });

  it('cannot approve the same request twice (400)', () =>
    http().patch(`/borrow-requests/${annLoanId}/approve`).set(auth(steward)).expect(400));

  it('another member cannot borrow when no units are left (409)', () =>
    http().post('/borrow-requests').set(auth(ben)).send({ itemId: drillId }).expect(409));

  it('an overdue loan shows a live late fee to its member', async () => {
    await prisma.borrowRequest.update({ where: { id: annLoanId }, data: { dueDate: new Date(Date.now() - 2 * 86_400_000) } });
    const mine = await http().get('/borrow-requests/mine').set(auth(ann)).expect(200);
    expect(mine.body[0]).toMatchObject({ isOverdue: true, currentFine: 100 });
  });

  it('return stores the backend-calculated late fee and frees the unit', async () => {
    const res = await http().patch(`/borrow-requests/${annLoanId}/return`).set(auth(steward)).expect(200);
    expect(res.body).toMatchObject({ status: 'RETURNED', daysLate: 2, fineAmount: 100 });
    const item = await http().get(`/items/${drillId}`).expect(200);
    expect(item.body.availableUnits).toBe(1);
  });

  it('cannot return a loan twice (400)', () =>
    http().patch(`/borrow-requests/${annLoanId}/return`).set(auth(steward)).expect(400));

  it('a steward can reject a request; the unit stays on the shelf', async () => {
    const req = await http().post('/borrow-requests').set(auth(ben)).send({ itemId: drillId }).expect(201);
    const res = await http().patch(`/borrow-requests/${req.body.id}/reject`).set(auth(steward)).expect(200);
    expect(res.body.status).toBe('REJECTED');
    const item = await http().get(`/items/${drillId}`).expect(200);
    expect(item.body.availableUnits).toBe(1);
  });

  it('a member can hold at most 5 active requests (6th is 409)', async () => {
    for (let i = 2; i <= 7; i++) {
      await prisma.item.create({ data: { name: `Item ${i}`, assetTag: `SHR-TST-00${i}`, totalUnits: 1, availableUnits: 1 } });
    }
    const items = await prisma.item.findMany({ where: { assetTag: { startsWith: 'SHR-TST' } }, orderBy: { id: 'asc' } });
    for (const it of items.slice(0, 5)) {
      await http().post('/borrow-requests').set(auth(ben)).send({ itemId: it.id }).expect(201);
    }
    await http().post('/borrow-requests').set(auth(ben)).send({ itemId: items[5].id }).expect(409);
  });

  it('a steward can filter all requests by status; members cannot list them', async () => {
    const res = await http().get('/borrow-requests?status=RETURNED').set(auth(steward)).expect(200);
    expect(res.body.every((r: { status: string }) => r.status === 'RETURNED')).toBe(true);
    await http().get('/borrow-requests').set(auth(ann)).expect(403);
  });
});
