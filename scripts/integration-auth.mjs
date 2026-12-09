import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';

const auth = `http://127.0.0.1:${process.env.AUTH_PORT ?? 9001}/api/auth`;
const account = `http://127.0.0.1:${process.env.ACCOUNT_PORT ?? 9000}`;
const key = process.env.INTERNAL_API_KEY ?? 'local_only_change_me';
const password = 'StrongTestPass123!';
const email = () => `integration-${randomUUID()}@example.test`;
const internal = {'x-internal-api-key': key};

async function request(url, {method = 'GET', body, headers = {}} = {}) {
  const response = await fetch(url, {
    method,
    headers: {'content-type': 'application/json', ...headers},
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  const text = await response.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  return {status: response.status, data};
}
function expectStatus(result, expected) {
  assert.equal(result.status, expected, `Expected HTTP ${expected}, received ${result.status}: ${result.data?.message ?? ''}`);
}
const post = (path, body) => request(auth + path, {method: 'POST', body});
const bearer = token => ({authorization: `Bearer ${token}`});
async function register(address = email()) {
  const result = await post('/register', {email: address, password});
  expectStatus(result, 201);
  assert.ok(result.data.userId);
  assert.ok(result.data.accessToken);
  assert.ok(result.data.refreshToken);
  return {...result.data, email: address};
}

test('Auth -> Account -> PostgreSQL: registration persists a hashed password', async () => {
  const user = await register();
  const stored = await request(`${account}/internal/users/by-email/${encodeURIComponent(user.email)}`, {headers: internal});
  expectStatus(stored, 200);
  assert.equal(stored.data.id, user.userId);
  assert.equal(stored.data.email, user.email);
  assert.equal(stored.data.balance, '0');
  assert.match(stored.data.password_hash, /^\$2[aby]\$12\$/);
  assert.notEqual(stored.data.password_hash, password);
  const publicUser = await request(`${account}/api/users/${user.userId}`, {headers: internal});
  expectStatus(publicUser, 200);
  assert.equal(publicUser.data.id, user.userId);
  assert.ok(!Object.hasOwn(publicUser.data, 'password_hash'));
  assert.ok(!Object.hasOwn(publicUser.data, 'passwordHash'));
});

test('Auth -> Account: duplicate email (including different case) returns 409', async () => {
  const user = await register();
  expectStatus(await post('/register', {email: user.email.toUpperCase(), password}), 409);
  const login = await post('/login', {email: user.email, password});
  expectStatus(login, 201);
  assert.equal(login.data.userId, user.userId);
});

test('Auth validates registration DTO and rejects invalid requests with 400', async () => {
  expectStatus(await post('/register', {email: 'invalid-email', password}), 400);
  const address = email();
  expectStatus(await post('/register', {email: address, password: 'short'}), 400);
  expectStatus(await request(`${account}/internal/users/by-email/${encodeURIComponent(address)}`, {headers: internal}), 404);
  expectStatus(await post('/register', {email: email()}), 400);
});

test('Auth -> Account: valid login succeeds; wrong password and unknown user return 401', async () => {
  const user = await register();
  const login = await post('/login', {email: user.email, password});
  expectStatus(login, 201);
  assert.equal(login.data.userId, user.userId);
  expectStatus(await post('/login', {email: user.email, password: 'WrongPassword123!'}), 401);
  expectStatus(await post('/login', {email: email(), password}), 401);
});

test('Auth -> Redis: refresh rotation allows exactly one concurrent use', async () => {
  const user = await register();
  const results = await Promise.all([1, 2].map(() => post('/refresh', {refreshToken: user.refreshToken})));
  assert.deepEqual(results.map(r => r.status).sort(), [201, 401]);
  const renewed = results.find(r => r.status === 201).data;
  assert.notEqual(renewed.refreshToken, user.refreshToken);
  expectStatus(await post('/refresh', {refreshToken: user.refreshToken}), 401);
  expectStatus(await post('/refresh', {refreshToken: renewed.accessToken}), 401);
  expectStatus(await post('/refresh', {refreshToken: renewed.refreshToken}), 201);
});

test('Auth -> Account: protected endpoint rejects missing, invalid and refresh tokens', async () => {
  const user = await register();
  const me = await request(auth + '/me', {headers: bearer(user.accessToken)});
  expectStatus(me, 200);
  assert.equal(me.data.id, user.userId);
  assert.equal(me.data.email, user.email);
  assert.ok(!Object.hasOwn(me.data, 'password_hash'));
  expectStatus(await request(auth + '/me'), 401);
  expectStatus(await request(auth + '/me', {headers: bearer('not-a-jwt')}), 401);
  expectStatus(await request(auth + '/me', {headers: bearer(user.refreshToken)}), 401);
});

test('Account rejects missing or incorrect internal API key', async () => {
  const user = await register();
  const url = `${account}/internal/users/by-email/${encodeURIComponent(user.email)}`;
  expectStatus(await request(url), 401);
  expectStatus(await request(url, {headers: {'x-internal-api-key': 'invalid-key'}}), 401);
});
