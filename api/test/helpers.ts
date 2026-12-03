import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/prisma/prisma.service';

export async function createTestApp() {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();
  configureApp(app); // same ValidationPipe + CORS as production
  await app.init();
  return { app, prisma: app.get(PrismaService) };
}

export async function resetDb(prisma: PrismaService) {
  await prisma.$executeRawUnsafe(
    'TRUNCATE "WaitlistEntry","BorrowRequest","WishlistItem","Booking","Item","Category","Space","User" RESTART IDENTITY CASCADE',
  );
}

/** Stewards can't self-register, so create one straight in the DB, then log in over HTTP. */
export async function stewardToken(app: INestApplication, prisma: PrismaService) {
  await prisma.user.create({
    data: { name: 'Lib', email: 'lib@test.dev', password: await bcrypt.hash('Password123!', 4), role: 'STEWARD' },
  });
  const res = await request(app.getHttpServer())
    .post('/auth/login')
    .send({ email: 'lib@test.dev', password: 'Password123!' })
    .expect(200);
  return res.body.accessToken as string;
}

export async function memberToken(app: INestApplication, name: string) {
  const res = await request(app.getHttpServer())
    .post('/auth/register')
    .send({ name, email: `${name.toLowerCase()}@test.dev`, password: 'Password123!' })
    .expect(201);
  return res.body.accessToken as string;
}
