import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { describe, it } from 'node:test';
import { readGoogleReturn, startGoogleSignIn } from './google-sign-in';

const start = (next?: string) => startGoogleSignIn({ clientId: 'id-1', redirectUri: 'https://onyx.test/auth/google', next, now: 1_000 });

describe('Continue with Google', () => {
  it('asks Google for an ID token only, sent back to ONYX, with the nonce hashed', async () => {
    const { url, attempt } = await start('/pro/onboarding');
    const query = Object.fromEntries(new URL(url).searchParams);
    assert.deepEqual(query, {
      client_id: 'id-1',
      redirect_uri: 'https://onyx.test/auth/google',
      response_type: 'id_token',
      scope: 'openid email profile',
      prompt: 'select_account',
      state: attempt.state,
      nonce: createHash('sha256').update(attempt.nonce).digest('hex'),
    });
    assert.ok(!url.includes(attempt.nonce), 'the nonce itself never leaves the device before the token is back');
  });

  it('never uses the same values twice', async () => {
    const [a, b] = [await start(), await start()];
    assert.notEqual(a.attempt.state, b.attempt.state);
    assert.notEqual(a.attempt.nonce, b.attempt.nonce);
  });

  it('takes the token back and remembers where the person was going', async () => {
    const { attempt } = await start('/invitation?code=abc');
    assert.deepEqual(readGoogleReturn(`#state=${attempt.state}&id_token=aaa.bbb.ccc&authuser=0`, attempt, 2_000), {
      kind: 'token',
      token: 'aaa.bbb.ccc',
      nonce: attempt.nonce,
      next: '/invitation?code=abc',
    });
  });

  it('refuses an answer this device did not ask for, or that comes too late', async () => {
    const { attempt } = await start();
    assert.equal(readGoogleReturn('#state=other&id_token=a.b.c', attempt, 2_000).kind, 'failed');
    assert.equal(readGoogleReturn('#id_token=a.b.c', attempt, 2_000).kind, 'failed');
    assert.equal(readGoogleReturn(`#state=${attempt.state}&id_token=a.b.c`, null, 2_000).kind, 'failed');
    assert.equal(readGoogleReturn(`#state=${attempt.state}&id_token=a.b.c`, attempt, 1_000 + 31 * 60_000).kind, 'failed');
  });

  it('tells a change of mind from a failure', async () => {
    const { attempt } = await start('/jobs');
    assert.deepEqual(readGoogleReturn(`#error=access_denied&state=${attempt.state}`, attempt, 2_000), { kind: 'cancelled', next: '/jobs' });
    assert.deepEqual(readGoogleReturn(`#error=server_error&state=${attempt.state}`, attempt, 2_000), { kind: 'failed', detail: 'server_error' });
    assert.deepEqual(readGoogleReturn(`#state=${attempt.state}`, attempt, 2_000), { kind: 'failed', detail: 'no_token' });
  });
});
