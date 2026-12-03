import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, stewardToken, memberToken, resetDb } from './helpers';

/**
 * Full borrow lifecycle + the advanced feature (waitlist), end to end:
 * request -> approve -> (others queue) -> return -> next in line is held a unit -> they borrow it.
 */
describe('Borrow tracking + waitlist (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let lib: string;
  let ann: string;
  let ben: string;
  let cat: string;
  let itemId: number;

  const http = () => request(app.getHttpServer());
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

  beforeAll(async () => {
    process.env.FINE_PER_DAY = '50';
    ({ app, prisma } = await createTestApp());
    await resetDb(prisma);
    lib = await stewardToken(app, prisma);
    ann = await memberToken(app, 'Ann');
    ben = await memberToken(app, 'Ben');
    cat = await memberToken(app, 'Cat');
    const res = await http()
      .post('/items')
      .set(auth(lib))
      .send({ name: 'Pressure Washer', brand: 'Kärcher', assetTag: 'SHR-CLN-001', totalUnits: 1, replacementValue: 22000, co2PerLoanKg: 40 })
      .expect(201);
    itemId = res.body.id;
  });

  afterAll(async () => {
    await app.close();
  });

  let annRequestId: number;

  it('Ann requests the only unit, steward approves it', async () => {
    annRequestId = (await http().post('/borrow-requests').set(auth(ann)).send({ itemId }).expect(201)).body.id;
    const approved = await http().patch(`/borrow-requests/${annRequestId}/approve`).set(auth(lib)).expect(200);
    expect(approved.body.status).toBe('APPROVED');
    expect(approved.body.dueDate).toBeDefined();
    const item = await http().get(`/items/${itemId}`).expect(200);
    expect(item.body.availableUnits).toBe(0);
  });

  it('Ann cannot request the same item twice', () =>
    http().post('/borrow-requests').set(auth(ann)).send({ itemId }).expect(409));

  it('Ben cannot borrow (no units) but can join the waitlist at position 1', async () => {
    await http().post('/borrow-requests').set(auth(ben)).send({ itemId }).expect(409);
    const res = await http().post('/waitlist').set(auth(ben)).send({ itemId }).expect(201);
    expect(res.body).toMatchObject({ status: 'WAITING', position: 1 });
  });

  it('Cat joins at position 2; duplicates are rejected', async () => {
    const res = await http().post('/waitlist').set(auth(cat)).send({ itemId }).expect(201);
    expect(res.body.position).toBe(2);
    await http().post('/waitlist').set(auth(cat)).send({ itemId }).expect(409);
  });

  it('Ann (who has the item) cannot join its waitlist', () =>
    http().post('/waitlist').set(auth(ann)).send({ itemId }).expect(409));

  it('a late return stores a backend-calculated fine and notifies Ben (first in line)', async () => {
    // Make Ann's loan 3 days overdue.
    await prisma.borrowRequest.update({
      where: { id: annRequestId },
      data: { dueDate: new Date(Date.now() - 3 * 86400000) },
    });
    const mine = await http().get('/borrow-requests/mine').set(auth(ann)).expect(200);
    expect(mine.body[0]).toMatchObject({ isOverdue: true, currentFine: 150 });

    const res = await http().patch(`/borrow-requests/${annRequestId}/return`).set(auth(lib)).expect(200);
    expect(res.body).toMatchObject({ status: 'RETURNED', fineAmount: 150, daysLate: 3 });

    const benStatus = await http().get(`/waitlist/item/${itemId}`).set(auth(ben)).expect(200);
    expect(benStatus.body.entry.status).toBe('NOTIFIED');
    expect(new Date(benStatus.body.entry.reservedUntil).getTime()).toBeGreaterThan(Date.now());

    const catStatus = await http().get(`/waitlist/item/${itemId}`).set(auth(cat)).expect(200);
    expect(catStatus.body.entry).toMatchObject({ status: 'WAITING', position: 1 });
  });

  it("Cat cannot jump the queue and take Ben's held unit", () =>
    http().post('/borrow-requests').set(auth(cat)).send({ itemId }).expect(409));

  it('Ben borrows his held unit; his entry becomes FULFILLED', async () => {
    await http().post('/borrow-requests').set(auth(ben)).send({ itemId }).expect(201);
    const mine = await http().get('/waitlist/mine').set(auth(ben)).expect(200);
    expect(mine.body[0].status).toBe('FULFILLED');
  });

  it('an expired hold passes to the next member automatically', async () => {
    // Reset: Ben's request is rejected, so Cat gets notified; then her hold expires.
    const benReq = (await http().get('/borrow-requests/mine').set(auth(ben))).body[0];
    await http().patch(`/borrow-requests/${benReq.id}/reject`).set(auth(lib)).expect(200);
    const catEntry = (await http().get(`/waitlist/item/${itemId}`).set(auth(cat))).body.entry;
    expect(catEntry.status).toBe('NOTIFIED');

    await prisma.waitlistEntry.update({
      where: { id: catEntry.id },
      data: { reservedUntil: new Date(Date.now() - 1000) },
    });
    const after = await http().get('/waitlist/mine').set(auth(cat)).expect(200);
    expect(after.body[0].status).toBe('EXPIRED');
    // Nobody is left in the queue, so anyone may now borrow the free unit.
    await http().post('/borrow-requests').set(auth(ann)).send({ itemId }).expect(201);
  });

  it('impact counts only loans that actually went out (SDG 12 metric)', async () => {
    // Ann's returned loan + Ann's current loan (approved below) count; rejected/requested ones don't.
    const anns = (await http().get('/borrow-requests/mine').set(auth(ann))).body;
    await http().patch(`/borrow-requests/${anns[0].id}/approve`).set(auth(lib)).expect(200);
    const mine = await http().get('/impact/me').set(auth(ann)).expect(200);
    expect(mine.body).toEqual({ loans: 2, co2SavedKg: 80, moneySavedKes: 44000 });
    const benImpact = await http().get('/impact/me').set(auth(ben)).expect(200);
    expect(benImpact.body.loans).toBe(0); // his only request was rejected
    const community = await http().get('/impact').expect(200);
    expect(community.body).toMatchObject({ loans: 2, co2SavedKg: 80, members: 3, itemsShared: 1 });
    expect(community.body.mostBorrowed[0]).toMatchObject({ name: 'Pressure Washer', loans: 2 });
  });

  it('steward sees every active queue; members cannot', async () => {
    await http().get('/waitlist').set(auth(lib)).expect(200);
    await http().get('/waitlist').set(auth(ben)).expect(403);
  });
});
