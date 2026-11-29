// Smoke tests run by the CI pipeline (GitHub Actions) before every deployment.
// They do not need a database: they check public pages and that protected routes are locked down.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';

const { test } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');

test('health check responds', async () => {
  const res = await request(app).get('/health');
  assert.strictEqual(res.status, 200);
  assert.deepStrictEqual(res.body, { status: 'ok' });
});

test('login and register pages render', async () => {
  const login = await request(app).get('/login');
  assert.strictEqual(login.status, 200);
  assert.match(login.text, /Log in/);
  const register = await request(app).get('/register');
  assert.strictEqual(register.status, 200);
  assert.match(register.text, /Create account/);
});

for (const path of ['/dashboard', '/teachers', '/courses/new', '/students', '/users']) {
  test(`protected route ${path} redirects to /login without a token`, async () => {
    const res = await request(app).get(path);
    assert.strictEqual(res.status, 302);
    assert.strictEqual(res.headers.location, '/login');
  });
}

test('a token signed with the wrong secret is rejected', async () => {
  const forged = jwt.sign({ sub: '507f1f77bcf86cd799439011', role: 'admin' }, 'not-the-real-secret');
  const res = await request(app).get('/dashboard').set('Cookie', `token=${forged}`);
  assert.strictEqual(res.status, 302);
  assert.strictEqual(res.headers.location, '/login');
});

test('unknown pages return 404', async () => {
  const res = await request(app).get('/does-not-exist');
  assert.strictEqual(res.status, 404);
});
