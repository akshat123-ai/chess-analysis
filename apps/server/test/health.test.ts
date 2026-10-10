import { test, expect, describe } from 'vitest';
import Fastify from 'fastify';
import { buildApp } from '../src/app';

test('GET /health', async () => {
  const fastify = Fastify();
  fastify.get('/health', async () => ({ status: 'ok' }));
  const response = await fastify.inject({
    method: 'GET',
    url: '/health'
  });
  expect(response.statusCode).toBe(200);
  expect(JSON.parse(response.payload)).toEqual({ status: 'ok' });
});

describe('Production Health and Readiness Endpoints', () => {
  test('GET /health returns liveness with status ok, uptime and timestamp', async () => {
    const fakePool: any = {
      init: async () => {},
      dispose: async () => {},
      isReady: async () => true,
      totalEngines: 2,
      availableCount: 2,
    };
    const app = await buildApp(fakePool);
    try {
      const res = await app.inject({ method: 'GET', url: '/health' });
      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.status).toBe('ok');
      expect(typeof body.uptime).toBe('number');
      expect(typeof body.timestamp).toBe('string');
    } finally {
      await app.close();
    }
  });

  test('GET /ready returns 200 when engine pool is ready', async () => {
    const fakePool: any = {
      init: async () => {},
      dispose: async () => {},
      isReady: async () => true,
      totalEngines: 2,
      availableCount: 2,
    };
    const app = await buildApp(fakePool);
    try {
      const res = await app.inject({ method: 'GET', url: '/ready' });
      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.status).toBe('ready');
      expect(body.engines).toBe(2);
      expect(body.available).toBe(2);
    } finally {
      await app.close();
    }
  });

  test('GET /ready returns 503 when engine pool is not ready', async () => {
    const notReadyPool: any = {
      init: async () => {},
      dispose: async () => {},
      isReady: async () => false,
      totalEngines: 1,
      availableCount: 0,
    };
    const app = await buildApp(notReadyPool);
    try {
      const res = await app.inject({ method: 'GET', url: '/ready' });
      expect(res.statusCode).toBe(503);
      const body = res.json();
      expect(body.status).toBe('not_ready');
      expect(body.reason).toBe('NO_ENGINES_AVAILABLE');
    } finally {
      await app.close();
    }
  });
});
