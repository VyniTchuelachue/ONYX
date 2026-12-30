import { strict as assert } from 'node:assert';
import { after, before, describe, it } from 'node:test';
import { createDemoBackend } from './index';
import { memoryStorage } from '../storage';
import { isBackendError } from '../errors';
import type { OnyxBackend } from '../types';
import { TEAM_LEVELS } from '../../constants';
import { canChangeTeam } from '../../domain/team';

const AWA = { email: 'awa@example.cm', password: 'long-enough' };
const rejectsWith = (promise: Promise<unknown>, code: string) => assert.rejects(promise, (e: unknown) => isBackendError(e) && e.code === code);

describe('ONYX team', () => {
  let backend: OnyxBackend;
  before(async () => {
    backend = await createDemoBackend({ storage: memoryStorage(), simulate: false, latencyMs: [0, 0] });
  });
  after(() => backend.dispose());

  it('lets nobody rise above the person who acts', () => {
    const states = [...TEAM_LEVELS, null];
    for (const from of states) for (const to of states) assert.equal(canChangeTeam('manager', from, to), false);
    assert.equal(canChangeTeam(null, null, 'admin'), false);
    for (const to of states) assert.equal(canChangeTeam('admin', 'owner', to), false);
    for (const from of states) assert.equal(canChangeTeam('admin', from, 'owner'), false);
    assert.equal(canChangeTeam('admin', 'admin', 'manager'), false);
    assert.equal(canChangeTeam('admin', null, 'admin'), true);
    assert.equal(canChangeTeam('admin', 'manager', null), true);
  });

  it('gives access to an existing account, then takes it back', async () => {
    await backend.auth.signUp({ ...AWA, fullName: 'Awa Ngo', phone: null, intent: 'driver', locale: 'fr' });
    assert.equal((await backend.auth.getSession())!.profile.teamLevel, null);
    await rejectsWith(backend.admin.team(), 'forbidden');
    await rejectsWith(backend.admin.setTeamLevel(AWA.email, 'owner'), 'forbidden');

    await backend.auth.demo!.signInAs('admin');
    await rejectsWith(backend.admin.setTeamLevel(AWA.email, 'admin'), 'not_found');
    await rejectsWith(backend.admin.inviteToTeam('jeanpaul@demo.onyx', 'manager'), 'conflict');
    const old = await backend.admin.inviteToTeam(AWA.email, 'manager');
    const code = await backend.admin.inviteToTeam(' AWA@example.cm ', 'manager');
    assert.equal((await backend.admin.teamInvites()).length, 1);
    assert.equal(await backend.auth.teamInvitation(old), null, 'a new link replaces the old one');
    await rejectsWith(backend.auth.acceptTeamInvitation(code), 'forbidden');
    await backend.auth.signOut();
    assert.deepEqual([(await backend.auth.teamInvitation(code))!.email, (await backend.auth.teamInvitation(code))!.invitedBy], [AWA.email, 'Équipe ONYX']);
    await backend.auth.signIn(AWA);
    assert.equal(await backend.auth.acceptTeamInvitation(code), 'manager');
    await rejectsWith(backend.auth.acceptTeamInvitation(code), 'not_found');
    assert.ok((await backend.admin.search('arielle')).people.length === 1);

    await backend.auth.demo!.signInAs('admin');
    const [owner, manager] = await backend.admin.team();
    assert.deepEqual([owner!.level, manager!.level, manager!.addedBy], ['owner', 'manager', 'Équipe ONYX']);
    await rejectsWith(backend.admin.removeFromTeam(owner!.userId), 'limit_reached');

    await backend.auth.signIn(AWA);
    assert.equal((await backend.admin.metrics()).revenue, null);
    assert.ok((await backend.admin.performance()).every((p) => p.revenue30d === null));
    assert.ok((await backend.admin.technicians()).length > 0);
    await rejectsWith(backend.admin.payments(), 'forbidden');
    await rejectsWith(backend.admin.team(), 'forbidden');

    await backend.auth.demo!.signInAs('admin');
    await backend.admin.removeFromTeam(manager!.userId);
    await backend.auth.signIn(AWA);
    await rejectsWith(backend.admin.metrics(), 'forbidden');
  });
});
