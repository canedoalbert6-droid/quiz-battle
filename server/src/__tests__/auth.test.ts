import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { app } from '../app';

// Mock Prisma
vi.mock('../app', async () => {
  const actual = await vi.importActual('../app') as any;
  return {
    ...actual,
    prisma: {
      user: {
        findUnique: vi.fn(),
      },
    },
  };
});

describe('Auth Routes', () => {
  it('GET /health should return 200', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});
