import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, memberToken, resetDb } from './helpers';

describe('Catalog search + wishlist (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let member: string;
  const ids: number[] = [];

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    await resetDb(prisma);
    member = await memberToken(app, 'Reader');
    const category = await prisma.category.create({ data: { name: 'Fiction' } });
    for (let i = 1; i <= 15; i++) {
      const b = await prisma.item.create({
        data: {
          name: i === 1 ? 'Cordless Drill' : `Item ${String(i).padStart(2, '0')}`,
          brand: i === 1 ? 'Bosch' : 'Generic',
          assetTag: `SHR-TST-${String(i).padStart(3, '0')}`,
          categoryId: i <= 5 ? category.id : null,
          availableUnits: i % 2,
        },
      });
      ids.push(b.id);
    }
  });

  afterAll(async () => {
    await app.close();
  });

  it('searches name/brand/asset tag case-insensitively', async () => {
    const res = await request(app.getHttpServer()).get('/items?search=BOSCH').expect(200);
    expect(res.body.data.map((b: { name: string }) => b.name)).toEqual(['Cordless Drill']);
    const byTag = await request(app.getHttpServer()).get('/items?search=shr-tst-001').expect(200);
    expect(byTag.body.data[0].name).toBe('Cordless Drill');
  });

  it('paginates', async () => {
    const res = await request(app.getHttpServer()).get('/items?page=2&limit=10').expect(200);
    expect(res.body.data).toHaveLength(5);
    expect(res.body.meta).toMatchObject({ total: 15, page: 2, totalPages: 2 });
  });

  it('filters by category and availability', async () => {
    const res = await request(app.getHttpServer()).get('/items?available=true&limit=50').expect(200);
    expect(res.body.data.every((b: { availableUnits: number }) => b.availableUnits > 0)).toBe(true);
    const byCategory = await request(app.getHttpServer()).get(`/items?categoryId=${(await prisma.category.findFirst())!.id}`).expect(200);
    expect(byCategory.body.meta.total).toBe(5);
  });

  it('rejects a silly page size', () => request(app.getHttpServer()).get('/items?limit=5000').expect(400));

  it('404s for an unknown item', () => request(app.getHttpServer()).get('/items/999999').expect(404));

  it('wishlist: add is idempotent, list and remove work, and it requires login', async () => {
    const srv = app.getHttpServer();
    await request(srv).get('/wishlist').expect(401);
    await request(srv).post('/wishlist').set('Authorization', `Bearer ${member}`).send({ itemId: ids[0] }).expect(201);
    await request(srv).post('/wishlist').set('Authorization', `Bearer ${member}`).send({ itemId: ids[0] }).expect(201);
    const list = await request(srv).get('/wishlist').set('Authorization', `Bearer ${member}`).expect(200);
    expect(list.body).toHaveLength(1);
    await request(srv).delete(`/wishlist/${ids[0]}`).set('Authorization', `Bearer ${member}`).expect(200);
    const after = await request(srv).get('/wishlist').set('Authorization', `Bearer ${member}`).expect(200);
    expect(after.body).toHaveLength(0);
  });
});
