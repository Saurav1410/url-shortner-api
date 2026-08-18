import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/app.js';
import { pool, initDatabase } from '../src/config/db.js';

test.before(async () => {
  await initDatabase();
});

test.after(async () => {
  await pool.end();
});

test('API Integration Suite', async (t) => {
  let createdCode = '';
  const customTestCode = `test-${Date.now()}`;

  await t.test('GET /health - should return status ok with database connected', async () => {
    const res = await request(app).get('/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
    assert.equal(res.body.database.status, 'connected');
  });

  await t.test('POST /api/links - should reject invalid URL', async () => {
    const res = await request(app)
      .post('/api/links')
      .send({ url: 'invalid-url-string' });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error.code, 'INVALID_URL');
  });

  await t.test('POST /api/links - should reject reserved custom code', async () => {
    const res = await request(app)
      .post('/api/links')
      .send({ url: 'https://example.com/target', customCode: 'api' });

    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'RESERVED_CODE');
  });

  await t.test('POST /api/links - should shorten a valid URL with auto-generated code', async () => {
    const res = await request(app)
      .post('/api/links')
      .send({ url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP' });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.code);
    assert.equal(res.body.data.originalUrl, 'https://developer.mozilla.org/en-US/docs/Web/HTTP');
    assert.equal(res.body.data.clicksCount, 0);

    createdCode = res.body.data.code;
  });

  await t.test('POST /api/links - should create link with valid custom code', async () => {
    const res = await request(app)
      .post('/api/links')
      .send({
        url: 'https://github.com',
        customCode: customTestCode
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.data.code, customTestCode);
    assert.equal(res.body.data.originalUrl, 'https://github.com/');
  });

  await t.test('POST /api/links - should return 409 Conflict for duplicate custom code', async () => {
    const res = await request(app)
      .post('/api/links')
      .send({
        url: 'https://github.com/duplicate',
        customCode: customTestCode
      });

    assert.equal(res.status, 409);
    assert.equal(res.body.error.code, 'CODE_ALREADY_EXISTS');
  });

  await t.test('GET /:code - should redirect (302) to target long URL and record click', async () => {
    const res = await request(app)
      .get(`/${customTestCode}`)
      .set('Referer', 'https://twitter.com')
      .set('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0');

    assert.equal(res.status, 302);
    assert.equal(res.headers.location, 'https://github.com/');
  });

  await t.test('GET /api/links/:code/analytics - should return click analytics with referrers', async () => {
    // Wait briefly for background click logging
    await new Promise((r) => setTimeout(r, 600));

    const res = await request(app).get(`/api/links/${customTestCode}/analytics`);
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.analytics.totalClicks >= 1);
    assert.ok(Array.isArray(res.body.data.analytics.topReferrers));
    assert.ok(Array.isArray(res.body.data.analytics.clicksByDay));
  });

  await t.test('GET /api/links - should list shortened links', async () => {
    const res = await request(app).get('/api/links?limit=5');
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.body.data));
    assert.ok(res.body.pagination);
  });

  await t.test('DELETE /api/links/:code - should delete short link and cascade analytics', async () => {
    const res = await request(app).delete(`/api/links/${customTestCode}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.code, customTestCode);

    // Verify 404 on subsequent lookups
    const getRes = await request(app).get(`/api/links/${customTestCode}`);
    assert.equal(getRes.status, 404);

    // Cleanup auto-generated code link
    if (createdCode) {
      await request(app).delete(`/api/links/${createdCode}`);
    }
  });
});
