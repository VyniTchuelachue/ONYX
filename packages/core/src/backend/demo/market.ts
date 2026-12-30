import {
  MAX_OPEN_JOBS_PER_CLIENT,
  MAX_SERVICES_PER_TECHNICIAN,
  SPECIALTY_CATEGORY,
  type ProposalStart,
  type Specialty,
  type UserRole,
} from '../../constants';
import { generateRequestCode, uuid } from '../../domain/codes';
import { coarsen, haversineKm, placeLabelFor } from '../../domain/geo';
import { matchesText, shortName } from '../../domain/market';
import { isActive } from '../../domain/status';
import { jobInputSchema, messageBodySchema, proposalInputSchema, serviceInputSchema, serviceOrderSchema } from '../../schemas';
import { DEMO_USER_IDS } from '../../seed/technicians';
import type {
  Conversation,
  JobListing,
  JobPost,
  Profile,
  Proposal,
  ReceivedProposal,
  RequestEvent,
  ServiceListing,
  ServiceOffer,
  ServiceRequest,
  Technician,
  TechnicianPrivate,
} from '../../types';
import { BackendError } from '../errors';
import type { JobsPort, MessagesPort, ServicesPort } from '../types';
import type { ZodType } from 'zod';
import type { DemoConversation, DemoDb, DemoJob, DemoStore } from './store';

/** What the marketplace needs from the demo backend. */
export interface DemoContext {
  store: DemoStore;
  delay: () => Promise<unknown>;
  iso: () => string;
  requireMe: () => Profile;
  myTech: () => TechnicianPrivate | null;
  requireTech: (verified?: boolean) => TechnicianPrivate;
  techById: (id: string | null) => TechnicianPrivate | null;
  toPublic: (t: TechnicianPrivate) => Technician;
  log: (r: ServiceRequest, type: RequestEvent['type'], actorRole: UserRole | null, data?: RequestEvent['data']) => void;
  validate: <T>(schema: ZodType<T>, input: unknown) => T;
  clone: <T>(value: T) => T;
}

const FEED_RADIUS_KM = 40;

export function createDemoMarket(ctx: DemoContext) {
  const { store, delay, iso, requireMe, myTech, requireTech, techById, toPublic, log, validate, clone } = ctx;
  const db = (): DemoDb => store.db;

  // ── helpers ────────────────────────────────────────────────────────────────
  const publicJob = (j: DemoJob): JobPost => {
    const { location: _l, landmark: _m, contactName: _n, contactPhone: _p, ...job } = j;
    return { ...job, proposalCount: db().proposals.filter((p) => p.jobId === j.id && p.status !== 'withdrawn').length };
  };
  /** Professionals never see the number plate, the exact place or the phone number. */
  const listedJob = (j: DemoJob): JobPost => ({ ...publicJob(j), clientId: null, vehicle: { ...j.vehicle, plate: null } });
  const jobById = (id: string): DemoJob => {
    const job = db().jobs.find((j) => j.id === id);
    if (!job) throw new BackendError('not_found');
    return job;
  };
  const proposalById = (id: string): Proposal => {
    const p = db().proposals.find((x) => x.id === id);
    if (!p) throw new BackendError('not_found');
    return p;
  };
  const myJobOf = (proposal: Proposal): DemoJob => {
    const job = jobById(proposal.jobId);
    if (job.clientId !== requireMe().id) throw new BackendError('forbidden');
    return job;
  };
  const serviceListing = (s: ServiceOffer, center: { lat: number; lng: number }): ServiceListing | null => {
    const t = techById(s.technicianId);
    return t && t.verificationStatus === 'verified' ? clone({ ...s, technician: toPublic(t), distanceKm: haversineKm(center, t.location) }) : null;
  };

  /** A request that already has its price: from a hired proposal or a service order. */
  const agreedRequest = (fields: Partial<ServiceRequest> & Pick<ServiceRequest, 'driverId' | 'source' | 'title' | 'agreedPrice' | 'category' | 'vehicle' | 'location' | 'landmark' | 'contactName' | 'contactPhone'>): ServiceRequest => {
    const at = iso();
    return {
      id: uuid(),
      code: generateRequestCode(),
      requestedTechnicianId: null,
      technicianId: null,
      status: 'pending',
      jobPostId: null,
      serviceId: null,
      description: '',
      urgency: 'low',
      aiSummary: null,
      placeLabel: placeLabelFor(fields.location),
      diagnosis: null,
      technicianLocation: null,
      createdAt: at,
      acceptedAt: null,
      enRouteAt: null,
      arrivedAt: null,
      startedAt: null,
      completedAt: null,
      cancelledAt: null,
      cancelReason: null,
      cancelledBy: null,
      updatedAt: at,
      ...fields,
    };
  };

  const hire = (job: DemoJob, proposal: Proposal): ServiceRequest => {
    if (job.status !== 'open' || !['submitted', 'shortlisted'].includes(proposal.status)) throw new BackendError('conflict');
    const tech = techById(proposal.technicianId);
    if (!tech || tech.verificationStatus !== 'verified') throw new BackendError('not_found');
    const request = agreedRequest({
      driverId: job.clientId,
      contactName: job.contactName,
      contactPhone: job.contactPhone,
      technicianId: tech.id,
      status: 'accepted',
      acceptedAt: iso(),
      source: 'job',
      title: job.title,
      agreedPrice: proposal.price,
      jobPostId: job.id,
      category: SPECIALTY_CATEGORY[job.specialty],
      description: job.description,
      vehicle: clone(job.vehicle),
      location: { ...job.location },
      landmark: job.landmark,
      placeLabel: job.placeLabel,
    });
    db().requests.unshift(request);
    log(request, 'hired', 'driver', { technicianName: tech.businessName, amount: proposal.price });
    proposal.status = 'accepted';
    for (const p of db().proposals) if (p.jobId === job.id && p.id !== proposal.id && p.status !== 'withdrawn') p.status = 'declined';
    job.status = 'hired';
    job.requestId = request.id;
    return request;
  };

  // ── conversations ──────────────────────────────────────────────────────────
  const sideOf = (c: DemoConversation): 'client' | 'technician' | null => {
    const user = requireMe();
    if (c.clientId === user.id) return 'client';
    return myTech()?.id === c.technicianId ? 'technician' : null;
  };
  const messagesOf = (id: string) => db().messages.filter((m) => m.conversationId === id).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const toConversation = (c: DemoConversation, side: 'client' | 'technician'): Conversation => {
    const tech = techById(c.technicianId);
    const messages = messagesOf(c.id);
    const last = messages.at(-1);
    const readAt = side === 'client' ? c.clientReadAt : c.technicianReadAt;
    return {
      id: c.id,
      clientName: shortName(db().profiles.find((p) => p.id === c.clientId)?.fullName ?? ''),
      technicianId: c.technicianId,
      technicianName: tech?.businessName ?? '',
      technicianPhotoUrl: tech?.photoUrl ?? null,
      side,
      lastMessage: last?.body ?? null,
      lastMessageAt: last?.createdAt ?? c.createdAt,
      unread: messages.filter((m) => m.from !== side && m.createdAt > readAt).length,
    };
  };
  const requireConversation = (id: string) => {
    const conversation = db().conversations.find((c) => c.id === id);
    if (!conversation) throw new BackendError('not_found');
    const side = sideOf(conversation);
    if (!side) throw new BackendError('forbidden');
    return { conversation, side };
  };
  const post = (c: DemoConversation, from: 'client' | 'technician', body: string) => {
    const at = iso();
    db().messages.push({ id: uuid(), conversationId: c.id, from, body, createdAt: at });
    if (from === 'client') c.clientReadAt = at;
    else c.technicianReadAt = at;
  };

  // ── ports ──────────────────────────────────────────────────────────────────
  const jobs: JobsPort = {
    async create(input) {
      const user = requireMe();
      const data = validate(jobInputSchema, input);
      await delay();
      if (db().jobs.filter((j) => j.clientId === user.id && j.status === 'open').length >= MAX_OPEN_JOBS_PER_CLIENT) throw new BackendError('limit_reached');
      const job: DemoJob = {
        id: uuid(),
        clientId: user.id,
        clientName: shortName(data.contactName),
        title: data.title,
        description: data.description,
        specialty: data.specialty,
        vehicle: data.vehicle,
        budget: data.budget,
        timing: data.timing,
        placeLabel: input.placeLabel ?? placeLabelFor(data.location),
        status: 'open',
        requestId: null,
        createdAt: iso(),
        location: data.location,
        landmark: data.landmark,
        contactName: data.contactName,
        contactPhone: data.contactPhone,
      };
      store.mutate((d) => d.jobs.push(job));
      return clone(publicJob(job));
    },
    async listMine() {
      const user = requireMe();
      await delay();
      return db()
        .jobs.filter((j) => j.clientId === user.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((j) => clone(publicJob(j)));
    },
    async get(id) {
      const user = requireMe();
      await delay();
      const job = db().jobs.find((j) => j.id === id);
      if (!job || (job.clientId !== user.id && user.role !== 'admin')) return null;
      const proposals = db()
        .proposals.filter((p) => p.jobId === id && p.status !== 'withdrawn')
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .flatMap((p): ReceivedProposal[] => {
          const t = techById(p.technicianId);
          return t ? [{ ...p, technician: toPublic(t), distanceKm: haversineKm(job.location, t.location) }] : [];
        });
      return clone({ job: publicJob(job), proposals });
    },
    async close(id) {
      const user = requireMe();
      await delay();
      store.mutate((d) => {
        const job = jobById(id);
        if (job.clientId !== user.id) throw new BackendError('forbidden');
        if (job.status !== 'open') throw new BackendError('invalid_transition');
        job.status = 'closed';
        for (const p of d.proposals) if (p.jobId === id && p.status !== 'withdrawn') p.status = 'declined';
      });
    },
    async shortlist(proposalId, shortlisted) {
      requireMe();
      await delay();
      store.mutate(() => {
        const p = proposalById(proposalId);
        myJobOf(p);
        if (p.status !== 'submitted' && p.status !== 'shortlisted') throw new BackendError('invalid_transition');
        p.status = shortlisted ? 'shortlisted' : 'submitted';
      });
    },
    async decline(proposalId) {
      requireMe();
      await delay();
      store.mutate(() => {
        const p = proposalById(proposalId);
        myJobOf(p);
        if (p.status !== 'submitted' && p.status !== 'shortlisted') throw new BackendError('invalid_transition');
        p.status = 'declined';
      });
    },
    async hire(proposalId, price) {
      requireMe();
      await delay();
      let request!: ServiceRequest;
      store.mutate(() => {
        const p = proposalById(proposalId);
        if (p.price !== price) throw new BackendError('conflict');
        request = hire(myJobOf(p), p);
      });
      return clone(request);
    },
    async feed() {
      const t = requireTech(false);
      await delay();
      return db()
        .jobs.filter((j) => j.status === 'open' && j.clientId !== t.userId)
        .map((j): JobListing => ({ ...listedJob(j), approxLocation: coarsen(j.location), distanceKm: haversineKm(t.location, j.location), myProposal: proposalOf(t, j.id) }))
        .filter((j) => j.distanceKm <= Math.max(FEED_RADIUS_KM, t.serviceRadiusKm))
        .sort((a, b) => Number(t.specialties.includes(b.specialty)) - Number(t.specialties.includes(a.specialty)) || b.createdAt.localeCompare(a.createdAt))
        .map(clone);
    },
    async listing(id) {
      const t = requireTech(false);
      await delay();
      const job = db().jobs.find((j) => j.id === id);
      const mine = proposalOf(t, id);
      if (!job || (job.status !== 'open' && !mine)) return null;
      return clone({ ...listedJob(job), approxLocation: coarsen(job.location), distanceKm: haversineKm(t.location, job.location), myProposal: mine });
    },
    async propose(jobId, input) {
      const t = requireTech();
      const data = validate(proposalInputSchema, input);
      await delay();
      store.mutate((d) => {
        const job = jobById(jobId);
        if (job.clientId === t.userId) throw new BackendError('forbidden');
        if (job.status !== 'open') throw new BackendError('conflict');
        const existing = d.proposals.find((p) => p.jobId === jobId && p.technicianId === t.id);
        if (existing && (existing.status === 'accepted' || existing.status === 'declined')) throw new BackendError('conflict');
        if (existing && existing.status !== 'withdrawn') Object.assign(existing, data);
        else if (existing) Object.assign(existing, data, { status: 'submitted', createdAt: iso() });
        else d.proposals.push({ id: uuid(), jobId, technicianId: t.id, ...data, status: 'submitted', createdAt: iso() });
      });
    },
    async withdraw(proposalId) {
      const t = requireTech(false);
      await delay();
      store.mutate(() => {
        const p = proposalById(proposalId);
        if (p.technicianId !== t.id) throw new BackendError('forbidden');
        if (p.status !== 'submitted' && p.status !== 'shortlisted') throw new BackendError('invalid_transition');
        p.status = 'withdrawn';
      });
    },
    async sentProposals() {
      const t = requireTech(false);
      await delay();
      return db()
        .proposals.filter((p) => p.technicianId === t.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((p) => clone({ ...p, job: listedJob(jobById(p.jobId)) }));
    },
    subscribe: (onChange) => store.subscribe(onChange),
  };
  function proposalOf(t: TechnicianPrivate, jobId: string): Proposal | null {
    return db().proposals.find((p) => p.jobId === jobId && p.technicianId === t.id && p.status !== 'withdrawn') ?? null;
  }

  const services: ServicesPort = {
    async search(q) {
      await delay();
      return db()
        .services.filter((s) => s.active && (!q.specialty || s.specialty === q.specialty))
        .flatMap((s) => serviceListing(s, q.center) ?? [])
        .filter((s) => matchesText(q.text, s.title, s.description, s.technician.businessName))
        .sort((a, b) => b.ordersCount - a.ordersCount)
        .slice(0, q.limit ?? 60);
    },
    async get(id, center) {
      await delay();
      const s = db().services.find((x) => x.id === id);
      if (!s || (!s.active && s.technicianId !== myTech()?.id)) return null;
      return serviceListing(s, center);
    },
    async byTechnician(technicianId) {
      await delay();
      return clone(db().services.filter((s) => s.active && s.technicianId === technicianId));
    },
    async order(serviceId, input) {
      const user = requireMe();
      const data = validate(serviceOrderSchema, input);
      await delay();
      const service = db().services.find((s) => s.id === serviceId && s.active);
      const tier = service?.tiers.find((x) => x.id === data.tier);
      const tech = techById(service?.technicianId ?? null);
      if (!service || !tier || tech?.verificationStatus !== 'verified') throw new BackendError('not_found');
      if (tech.userId === user.id) throw new BackendError('forbidden');
      if (db().requests.filter((r) => r.driverId === user.id && r.source === 'service' && r.status === 'pending').length >= MAX_OPEN_JOBS_PER_CLIENT) throw new BackendError('limit_reached');
      const request = agreedRequest({
        driverId: user.id,
        contactName: data.contactName,
        contactPhone: data.contactPhone,
        requestedTechnicianId: tech.id,
        source: 'service',
        title: `${service.title} (${tier.title})`.slice(0, 160),
        agreedPrice: tier.price,
        serviceId: service.id,
        category: SPECIALTY_CATEGORY[service.specialty],
        description: data.note,
        vehicle: data.vehicle,
        location: data.location,
        landmark: data.landmark,
        placeLabel: input.placeLabel ?? placeLabelFor(data.location),
      });
      store.mutate((d) => {
        d.requests.unshift(request);
        log(request, 'created', 'driver');
      });
      return clone(request);
    },
    async mine() {
      const t = requireTech(false);
      await delay();
      return clone(db().services.filter((s) => s.technicianId === t.id));
    },
    async save(input, id) {
      const t = requireTech();
      const data = validate(serviceInputSchema, input);
      await delay();
      const existing = id ? db().services.find((s) => s.id === id) : null;
      if (id && existing?.technicianId !== t.id) throw new BackendError(existing ? 'forbidden' : 'not_found');
      if (!existing && db().services.filter((s) => s.technicianId === t.id).length >= MAX_SERVICES_PER_TECHNICIAN) throw new BackendError('limit_reached');
      const service: ServiceOffer = existing ?? { id: uuid(), technicianId: t.id, active: true, ordersCount: 0, createdAt: iso(), ...data };
      store.mutate((d) => {
        if (existing) Object.assign(existing, data);
        else d.services.push(service);
      });
      return clone(service);
    },
    async setActive(id, active) {
      const t = requireTech(false);
      await delay();
      store.mutate((d) => {
        const s = d.services.find((x) => x.id === id);
        if (!s) throw new BackendError('not_found');
        if (s.technicianId !== t.id) throw new BackendError('forbidden');
        s.active = active;
      });
    },
  };

  const messages: MessagesPort = {
    async conversations() {
      requireMe();
      await delay();
      return db()
        .conversations.flatMap((c) => {
          const side = sideOf(c);
          return side ? [toConversation(c, side)] : [];
        })
        .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
    },
    async open(target) {
      const user = requireMe();
      await delay();
      let clientId: string | null;
      let technicianId: string | null;
      if ('technicianId' in target) {
        clientId = user.id;
        technicianId = techById(target.technicianId)?.verificationStatus === 'verified' ? target.technicianId : null;
        if (technicianId && technicianId === myTech()?.id) throw new BackendError('forbidden');
      } else {
        const t = requireTech();
        technicianId = t.id;
        if ('jobId' in target) {
          clientId = jobById(target.jobId).clientId;
          if (!proposalOf(t, target.jobId)) throw new BackendError('forbidden');
        } else {
          const r = db().requests.find((x) => x.id === target.requestId);
          if (r?.technicianId !== t.id) throw new BackendError('forbidden');
          clientId = r.driverId;
        }
      }
      if (!clientId || !technicianId) throw new BackendError('not_found');
      const existing = db().conversations.find((c) => c.clientId === clientId && c.technicianId === technicianId);
      if (existing) return existing.id;
      const at = iso();
      const conversation: DemoConversation = { id: uuid(), clientId, technicianId, clientReadAt: at, technicianReadAt: at, createdAt: at };
      store.mutate((d) => d.conversations.push(conversation));
      return conversation.id;
    },
    async thread(id) {
      requireMe();
      await delay();
      const conversation = db().conversations.find((c) => c.id === id);
      const side = conversation && sideOf(conversation);
      return side ? { conversation: toConversation(conversation, side), messages: clone(messagesOf(id)) } : null;
    },
    async send(id, body) {
      requireMe();
      const text = validate(messageBodySchema, body);
      const { conversation, side } = requireConversation(id);
      store.mutate(() => post(conversation, side, text));
    },
    async markRead(id) {
      const { conversation, side } = requireConversation(id);
      if (!toConversation(conversation, side).unread) return;
      store.mutate(() => {
        if (side === 'client') conversation.clientReadAt = iso();
        else conversation.technicianReadAt = iso();
      });
    },
    subscribe: (onChange) => store.subscribe(onChange),
  };

  // ── simulator: seeded people answer the person trying the demo ──────────────
  const SIM = { firstProposalMs: 6_000, nextProposalMs: 9_000, replyMs: 4_500, shortlistMs: 9_000, hireMs: 24_000, maxProposals: 4 };
  const isScripted = (clientId: string | null) => {
    const p = db().profiles.find((x) => x.id === clientId);
    return Boolean(p && p.id !== DEMO_USER_IDS.driver && p.createdAt < db().createdAt);
  };

  function tick(now: number): boolean {
    const d = db();
    const age = (t: string) => now - Date.parse(t);
    let changed = false;

    for (const job of d.jobs) {
      if (job.status !== 'open') continue;
      const received = d.proposals.filter((p) => p.jobId === job.id);

      // Someone just posted a job: nearby professionals send proposals one after another.
      if (job.createdAt > d.createdAt && received.length < SIM.maxProposals && age(job.createdAt) > SIM.firstProposalMs + received.length * SIM.nextProposalMs) {
        const next = d.technicians
          .filter((t) => t.userId === null && t.verificationStatus === 'verified' && t.specialties.includes(job.specialty) && !received.some((p) => p.technicianId === t.id))
          .map((t) => ({ t, km: haversineKm(t.location, job.location) }))
          .filter(({ km }) => km <= 60)
          .sort((a, b) => a.km - b.km)[0]?.t;
        if (next) {
          const [base, hours, message] = PROPOSAL_TEMPLATES[job.specialty];
          const factor = [1, 0.86, 1.14, 0.94][received.length]!;
          const starts: ProposalStart[] = ['today', 'tomorrow', 'today', 'this_week'];
          d.proposals.push({
            id: uuid(),
            jobId: job.id,
            technicianId: next.id,
            price: Math.round(((job.budget ?? base) * factor) / 500) * 500,
            start: starts[received.length]!,
            durationHours: hours,
            message: `Bonjour ${job.clientName.split(' ')[0]}, ${message[received.length % message.length]}`,
            status: 'submitted',
            createdAt: new Date(now).toISOString(),
          });
          changed = true;
        }
      }

      // A professional trying the demo answered a seeded client: the client shortlists, then hires.
      if (isScripted(job.clientId)) {
        const mine = received.find((p) => p.createdAt > d.createdAt && techById(p.technicianId)?.userId);
        if (mine?.status === 'submitted' && age(mine.createdAt) > SIM.shortlistMs && age(mine.createdAt) < SIM.hireMs) {
          mine.status = 'shortlisted';
          changed = true;
        } else if (mine && ['submitted', 'shortlisted'].includes(mine.status) && age(mine.createdAt) > SIM.hireMs && mine.price <= (job.budget ?? Infinity) * 1.15) {
          hire(job, mine);
          changed = true;
        }
      }
    }

    for (const c of d.conversations) {
      const thread = messagesOf(c.id);
      const last = thread.at(-1);
      if (!last || last.createdAt < d.createdAt || age(last.createdAt) < SIM.replyMs) continue;
      const answers = last.from === 'client' ? techById(c.technicianId)?.userId === null : isScripted(c.clientId);
      if (!answers) continue;
      const replies = last.from === 'client' ? TECHNICIAN_REPLIES : CLIENT_REPLIES;
      post(c, last.from === 'client' ? 'technician' : 'client', replies[thread.length % replies.length]!);
      changed = true;
    }
    return changed;
  }

  /** Same rules as delete_my_account() in SQL: what the person wrote goes, finished work stays. */
  function forget(d: DemoDb, userId: string, technicianId: string | null) {
    const jobIds = new Set(d.jobs.filter((j) => j.clientId === userId).map((j) => j.id));
    const conversationIds = new Set(d.conversations.filter((c) => c.clientId === userId || c.technicianId === technicianId).map((c) => c.id));
    d.jobs = d.jobs.filter((j) => !jobIds.has(j.id));
    d.proposals = d.proposals.filter((p) => !jobIds.has(p.jobId) && p.technicianId !== technicianId);
    d.services = d.services.filter((s) => s.technicianId !== technicianId);
    d.conversations = d.conversations.filter((c) => !conversationIds.has(c.id));
    d.messages = d.messages.filter((m) => !conversationIds.has(m.conversationId));
    for (const r of d.requests) if (r.jobPostId && jobIds.has(r.jobPostId)) r.jobPostId = null;
  }

  const hasActivePlannedJob = (technicianId: string, exceptId: string) =>
    db().requests.some((r) => r.technicianId === technicianId && r.id !== exceptId && isActive(r.status) && (r.source === 'sos' || r.status !== 'accepted'));

  return { jobs, services, messages, tick, forget, hasActivePlannedJob };
}

const TECHNICIAN_REPLIES = [
  'Bien reçu. Je regarde mon planning et je vous confirme l’heure tout de suite.',
  'Oui, c’est possible. Envoyez-moi une photo quand vous pouvez, ça m’aidera à préparer les pièces.',
  'D’accord. Le prix annoncé ne change pas, sauf si une pièce est à remplacer, et je vous préviens avant.',
];
const CLIENT_REPLIES = [
  'Merci pour votre réponse ! Vous êtes disponible quand ?',
  'Très bien, ça me convient. Je reste joignable ici.',
  'Parfait, merci. Je vous confirme dans la journée.',
];

/** Usual price, hours, and how professionals of each trade answer. */
const PROPOSAL_TEMPLATES: Record<Specialty, [number, number, string[]]> = {
  mechanic: [
    35000,
    4,
    [
      'je fais ce travail chaque semaine. Je contrôle d’abord, je vous montre la pièce usée, puis je répare. Prix main-d’œuvre comprise.',
      'je peux passer chez vous pour regarder. Si c’est plus simple que prévu, je baisse le prix.',
      'pièces d’origine et travail garanti un mois. Je vous rends la voiture le jour même.',
    ],
  ],
  electrical: [22000, 3, ['j’ai le schéma électrique de ce modèle. Je cherche la cause avant de changer quoi que ce soit.', 'un faux contact, le plus souvent. Je viens avec le multimètre et les relais les plus courants.']],
  tires: [18000, 2, ['montage et équilibrage à la machine, valves neuves comprises.', 'je peux venir avec les pneus. Dites-moi la dimension écrite sur le flanc.']],
  towing: [30000, 2, ['j’ai un plateau disponible. Votre véhicule voyage les quatre roues levées, bien sanglé.', 'je passe par votre quartier demain matin, je peux vous faire un bon prix.']],
  battery: [48000, 1, ['je teste la batterie et l’alternateur sur place. Batterie neuve garantie 12 mois si nécessaire.', 'j’ai votre modèle en stock. Je reprends l’ancienne.']],
  diagnostics: [18000, 2, ['je passe la valise et je vous explique le résultat avec des mots simples, avec un prix pour la suite.', 'diagnostic complet avec essai sur route et rapport écrit.']],
  ac: [32000, 3, ['je cherche la fuite avant de recharger, sinon le gaz repart en quelques semaines.', 'recharge, contrôle du compresseur et filtre d’habitacle compris.']],
  bodywork: [45000, 24, ['je redresse, j’apprête et je peins à la teinte exacte. Envoyez-moi une photo de jour si possible.', 'travail propre, séchage compris. Comptez une journée complète.']],
};
