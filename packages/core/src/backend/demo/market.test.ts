import { strict as assert } from 'node:assert';
import { after, beforeEach, describe, it } from 'node:test';
import { createDemoBackend } from './index';
import { memoryStorage } from '../storage';
import { isBackendError } from '../errors';
import type { OnyxBackend } from '../types';
import { seedTechnicianId } from '../../seed/technicians';
import type { JobInput } from '../../schemas';

const DEMO_TECH = seedTechnicianId(1);
const AKWA = { lat: 4.0511, lng: 9.7085 };
const VISIT = {
  vehicle: { type: 'car', make: 'Toyota', model: 'Yaris', plate: 'LT 123 AB' },
  location: { lat: 4.05312, lng: 9.70024 },
  landmark: 'Portail bleu',
  contactName: 'Arielle Ekambi',
  contactPhone: '6 77 00 00 00',
} as const;
const JOB: JobInput = {
  ...VISIT,
  title: 'Changer les plaquettes avant',
  description: 'Les plaquettes avant grincent depuis deux semaines.',
  specialty: 'mechanic',
  budget: 30000,
  timing: 'this_week',
};
const OFFER = { price: 28000, start: 'tomorrow', durationHours: 2, message: 'Je viens avec les plaquettes, garanties six mois.' } as const;

async function rejectsWith(promise: Promise<unknown>, code: string) {
  await assert.rejects(promise, (e: unknown) => isBackendError(e) && e.code === code);
}

describe('marketplace (demo)', () => {
  let backend: OnyxBackend;
  const as = (role: 'driver' | 'technician') => backend.auth.demo!.signInAs(role);
  beforeEach(async () => {
    backend?.dispose();
    backend = await createDemoBackend({ storage: memoryStorage(), simulate: false, latencyMs: [0, 0] });
  });
  after(() => backend.dispose());

  it('goes from a posted job to paid work at the agreed price', async () => {
    await as('driver');
    const job = await backend.jobs.create(JOB);

    await as('technician');
    const listing = (await backend.jobs.feed()).find((j) => j.id === job.id)!;
    assert.ok(listing, 'the job reaches professionals');
    const seen = JSON.stringify(listing);
    for (const secret of ['Portail bleu', '77 00 00 00', '770000', 'LT 123 AB', '9.70024', 'Ekambi']) assert.ok(!seen.includes(secret), `the feed hides ${secret}`);
    await backend.jobs.propose(job.id, OFFER);
    await backend.jobs.propose(job.id, { ...OFFER, price: 27000 });
    assert.equal((await backend.jobs.sentProposals()).filter((p) => p.jobId === job.id).length, 1, 'sending again updates the proposal');

    await as('driver');
    const { proposals } = (await backend.jobs.get(job.id))!;
    assert.equal(proposals.length, 1);
    assert.equal(proposals[0]!.price, 27000);
    await rejectsWith(backend.jobs.hire(proposals[0]!.id, 28000), 'conflict');
    const request = await backend.jobs.hire(proposals[0]!.id, 27000);
    assert.equal(request.agreedPrice, 27000);
    assert.equal(request.status, 'accepted');
    assert.equal((await backend.jobs.get(job.id))!.job.status, 'hired');
    await rejectsWith(backend.jobs.hire(proposals[0]!.id, 27000), 'conflict');

    await as('technician');
    assert.ok(!(await backend.jobs.feed()).some((j) => j.id === job.id), 'a filled job leaves the feed');
    await backend.pro.advance(request.id, 'en_route');
    await backend.pro.advance(request.id, 'arrived');
    await backend.pro.advance(request.id, 'in_progress');
    await backend.pro.complete(request.id, { method: 'cash', amount: 27000 });
    await as('driver');
    assert.equal((await backend.requests.get(request.id))!.payment!.commission, 2700);
  });

  it('declines everyone else when a client hires', async () => {
    await as('driver');
    const job = (await backend.jobs.listMine()).find((j) => j.status === 'open')!;
    const before = (await backend.jobs.get(job.id))!.proposals;
    assert.ok(before.length > 1);
    await backend.jobs.hire(before[0]!.id, before[0]!.price);
    const after = (await backend.jobs.get(job.id))!.proposals;
    assert.ok(after.filter((p) => p.id !== before[0]!.id).every((p) => p.status === 'declined'));
  });

  it('orders a fixed-price service from the professional who sells it', async () => {
    const [service] = await backend.services.byTechnician(DEMO_TECH);
    await as('driver');
    const request = await backend.services.order(service!.id, { ...VISIT, tier: 'basic' });
    assert.equal(request.agreedPrice, service!.tiers[0]!.price);
    await as('technician');
    assert.ok((await backend.pro.inbox()).some((i) => i.id === request.id && i.isDirect && i.agreedPrice === request.agreedPrice));
  });

  it('takes a paused service off sale', async () => {
    await as('technician');
    const [service] = await backend.services.mine();
    await backend.services.setActive(service!.id, false);
    assert.ok(!(await backend.services.search({ center: AKWA, limit: 60 })).some((s) => s.id === service!.id));
    await as('driver');
    await assert.rejects(backend.services.order(service!.id, { ...VISIT, tier: 'basic' }));
  });

  it('carries messages between both sides and counts the unread ones', async () => {
    await as('driver');
    const id = await backend.messages.open({ technicianId: DEMO_TECH });
    await backend.messages.send(id, 'Êtes-vous libre demain ?');
    assert.equal(await backend.messages.open({ technicianId: DEMO_TECH }), id, 'one conversation per pair');
    await as('technician');
    const mine = (await backend.messages.conversations()).find((c) => c.id === id)!;
    assert.equal(mine.side, 'technician');
    assert.ok(mine.unread >= 1);
    assert.ok(!mine.clientName.includes('Ekambi'), 'only a first name and an initial');
    await backend.messages.markRead(id);
    assert.equal((await backend.messages.conversations()).find((c) => c.id === id)!.unread, 0);
    assert.equal((await backend.messages.thread(id))!.messages.at(-1)!.body, 'Êtes-vous libre demain ?');
  });

  it('asks visitors to sign in before posting', async () => {
    await rejectsWith(backend.jobs.create(JOB), 'unauthenticated');
  });
});
