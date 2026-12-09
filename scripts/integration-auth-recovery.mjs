import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';

const auth = `http://127.0.0.1:${process.env.AUTH_PORT ?? 9001}/api/auth`;
const account = `http://127.0.0.1:${process.env.ACCOUNT_PORT ?? 9000}`;
const password = 'StrongTestPass123!';
const key = process.env.INTERNAL_API_KEY ?? 'local_only_change_me';
const compose = (...args) => execFileSync('docker', ['compose', ...args], {stdio: 'inherit'});
const email = () => `outage-${randomUUID()}@example.test`;
async function register(address) {
  const response = await fetch(auth + '/register', {
    method: 'POST', headers: {'content-type': 'application/json'},
    body: JSON.stringify({email: address, password}),
    signal: AbortSignal.timeout(15000),
  });
  return {status: response.status, data: await response.json()};
}
async function checkHealth(expectedReady) {
  const base = auth.replace(/\/api\/auth$/, "");
  const live = await fetch(base + "/health", {signal: AbortSignal.timeout(10000)});
  assert.equal(live.status, 200);
  const ready = await fetch(base + "/ready", {signal: AbortSignal.timeout(10000)});
  assert.equal(ready.status, expectedReady);
}
async function waitReady(service) {
  compose('up', '--wait', '-d', service);
}

test('Auth returns 503 while Account is stopped and recovers after restart', async () => {
  const address = email();
  try {
    compose('stop', 'account');
    await checkHealth(503);
    const failure = await register(address);
    assert.equal(failure.status, 503);
    assert.equal(failure.data.message, 'Account unavailable');
  } finally {
    await waitReady('account');
  }
  assert.equal((await register(address)).status, 201);
  await checkHealth(200);
});

test('Auth returns 503 while Redis is stopped, without creating the user', async () => {
  const address = email();
  try {
    compose('stop', 'redis');
    await checkHealth(503);
    const failure = await register(address);
    assert.equal(failure.status, 503);
    assert.equal(failure.data.message, 'Session storage unavailable');
    const stored = await fetch(`${account}/internal/users/by-email/${encodeURIComponent(address)}`, {
      headers: {'x-internal-api-key': key}, signal: AbortSignal.timeout(5000),
    });
    assert.equal(stored.status, 404);
  } finally {
    await waitReady('redis');
  }
  // Redis may be healthy before ioredis reconnects; allow a bounded retry.
  for (let i = 0; i < 10; i++) {
    const result = await register(address);
    if (result.status === 201) {
      await checkHealth(200);
      return;
    }
    assert.equal(result.status, 503);
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  assert.fail('Auth did not recover after Redis restart');
});
