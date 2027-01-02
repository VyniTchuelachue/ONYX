import type {
  Availability,
  Locale,
  DocumentKind,
  RequestStatus,
  Specialty,
  TeamLevel,
  UserRole,
  VerificationStatus,
  CorridorId,
} from '../constants';
import type {
  CompleteInput,
  CreateRequestInput,
  JobInput,
  ProfilePatch,
  ProposalInput,
  PushDevice,
  QuoteInput,
  ReviewInput,
  ServiceInput,
  ServiceOrderInput,
  SignInInput,
  SignUpInput,
  TechnicianInput,
} from '../schemas';
import type {
  AdminMetrics,
  AdminSearchResults,
  Conversation,
  GeoPoint,
  InboxItem,
  JobDetail,
  JobListing,
  JobPost,
  Message,
  Payment,
  Profile,
  ProStats,
  RequestDetail,
  RequestListItem,
  Review,
  SentProposal,
  ServiceListing,
  ServiceOffer,
  ServiceRequest,
  Technician,
  TeamInvite,
  TeamMember,
  TechnicianDocument,
  TechnicianPerformance,
  TechnicianPrivate,
  TechnicianWithDistance,
} from '../types';

/**
 * The ONYX backend contract. The web app (and the future React Native app) talks only to
 * this interface; `createSupabaseBackend` is the production implementation and
 * `createDemoBackend` runs fully on-device for demos and UI work.
 */
export interface OnyxBackend {
  mode: 'supabase' | 'demo';
  auth: AuthPort;
  directory: DirectoryPort;
  requests: DriverRequestsPort;
  jobs: JobsPort;
  services: ServicesPort;
  messages: MessagesPort;
  pro: ProPort;
  admin: AdminPort;
  notifications: NotificationsPort;
  usage: UsagePort;
  /** Stop timers/subscriptions (tests, hot reload). */
  dispose(): void;
}

export interface Session {
  userId: string;
  email: string | null;
  profile: Profile;
}

export interface DemoAccount {
  role: UserRole;
  userId: string;
  name: string;
}

export interface AuthPort {
  getSession(): Promise<Session | null>;
  onChange(listener: (session: Session | null) => void): () => void;
  signIn(input: SignInInput): Promise<Session>;
  /**
   * Continue with Google: leaves the page for Google, and the session starts when the person
   * comes back to `/auth/sign-in` (then `redirectPath`, if given). Creates the account the first time.
   */
  signInWithProvider(provider: 'google', options?: { redirectPath?: string }): Promise<void>;
  /**
   * Ends a Google sign-in started from ONYX's own address (domain/google-sign-in.ts): `token` is the
   * ID token Google sent back, `nonce` the value kept on this device. Creates the account the first time.
   */
  signInWithGoogleToken(token: string, nonce: string): Promise<Session>;
  /** `redirectPath`: where the confirmation link should land, e.g. `/pro/onboarding`. */
  signUp(input: SignUpInput, options?: { redirectPath?: string }): Promise<{ session: Session | null; needsEmailConfirmation: boolean }>;
  /**
   * When email confirmation is on, sign-up ends with a code sent by email: this checks it and
   * signs the person in. (The email's link works too: it signs them in on /auth/callback.)
   */
  verifySignUpCode(email: string, code: string): Promise<Session>;
  resendSignUpCode(email: string): Promise<void>;
  /** Emails a link to choose a new password. Resolves the same way whether or not the address has an account. */
  requestPasswordReset(email: string): Promise<void>;
  /** Sets a new password for the signed-in user (after following the reset link). */
  updatePassword(password: string): Promise<void>;
  /**
   * Deletes the signed-in person's account and personal data, then signs out. Completed jobs
   * and their payments stay, anonymised. Fails with `conflict` while a job is still open.
   */
  deleteAccount(): Promise<void>;
  /** The invitation to the ONYX team behind a link, or null. Works signed out. */
  teamInvitation(code: string): Promise<Omit<TeamInvite, 'id' | 'createdAt'> | null>;
  /** Join the team with the invited address. `forbidden`: signed in with another address. */
  acceptTeamInvitation(code: string): Promise<TeamLevel>;
  /** Signs out on every device, or on this one only. */
  signOut(options?: { thisDeviceOnly?: boolean }): Promise<void>;
  updateProfile(patch: ProfilePatch): Promise<Profile>;
  /** Bearer token for calling ONYX HTTP APIs (e.g. the assistant). */
  getAccessToken(): Promise<string | null>;
  /** Demo backend only. */
  demo?: {
    accounts: DemoAccount[];
    signInAs(role: UserRole): Promise<Session>;
    reset(): Promise<void>;
  };
}

export interface NearbyQuery {
  center: GeoPoint;
  radiusKm: number;
  specialty?: Specialty | null;
  availableOnly?: boolean;
  corridor?: CorridorId | null;
  limit?: number;
}

export interface DirectoryPort {
  nearby(query: NearbyQuery): Promise<TechnicianWithDistance[]>;
  get(id: string): Promise<Technician | null>;
  reviews(technicianId: string, limit?: number): Promise<Review[]>;
  /** Everything a phone should keep for offline use around a point. */
  snapshot(center: GeoPoint, radiusKm: number): Promise<Technician[]>;
}

export interface DriverRequestsPort {
  create(input: CreateRequestInput & { placeLabel?: string | null }): Promise<ServiceRequest>;
  listMine(): Promise<RequestListItem[]>;
  get(id: string): Promise<RequestDetail | null>;
  cancel(id: string, reason: string): Promise<void>;
  respondToQuote(quoteId: string, accept: boolean): Promise<void>;
  review(input: ReviewInput): Promise<void>;
  /** Call `onChange` whenever the request, its quotes or its events change. */
  subscribe(id: string, onChange: () => void): () => void;
}

/** Planned work: clients post a job, professionals send proposals, the client hires one. */
export interface JobsPort {
  create(input: JobInput & { placeLabel?: string | null }): Promise<JobPost>;
  listMine(): Promise<JobPost[]>;
  get(id: string): Promise<JobDetail | null>;
  close(id: string): Promise<void>;
  shortlist(proposalId: string, shortlisted: boolean): Promise<void>;
  decline(proposalId: string): Promise<void>;
  /** Accept a proposal at the price the client saw (`conflict` if it has changed since). Returns the request that follows the work until payment. */
  hire(proposalId: string, price: number): Promise<ServiceRequest>;

  /** Open jobs for the signed-in professional, best matches first. */
  feed(): Promise<JobListing[]>;
  listing(id: string): Promise<JobListing | null>;
  propose(jobId: string, input: ProposalInput): Promise<void>;
  withdraw(proposalId: string): Promise<void>;
  sentProposals(): Promise<SentProposal[]>;
  /** Called when jobs or proposals may have changed. Implementations may poll. */
  subscribe(onChange: () => void): () => void;
}

export interface ServiceQuery {
  center: GeoPoint;
  specialty?: Specialty | null;
  text?: string | null;
  limit?: number;
}

export interface ServicesPort {
  search(query: ServiceQuery): Promise<ServiceListing[]>;
  get(id: string, center: GeoPoint): Promise<ServiceListing | null>;
  byTechnician(technicianId: string): Promise<ServiceOffer[]>;
  order(serviceId: string, input: ServiceOrderInput & { placeLabel?: string | null }): Promise<ServiceRequest>;
  mine(): Promise<ServiceOffer[]>;
  /** Create, or replace when `id` is given. */
  save(input: ServiceInput, id?: string | null): Promise<ServiceOffer>;
  setActive(id: string, active: boolean): Promise<void>;
}

/** Who to write to: a professional, the client of a job I sent a proposal to, or of a request I work on. */
export type ConversationTarget = { technicianId: string } | { jobId: string } | { requestId: string };

export interface MessagesPort {
  conversations(): Promise<Conversation[]>;
  open(target: ConversationTarget): Promise<string>;
  thread(id: string): Promise<{ conversation: Conversation; messages: Message[] } | null>;
  send(id: string, body: string): Promise<void>;
  markRead(id: string): Promise<void>;
  subscribe(onChange: () => void): () => void;
}

export interface ProPort {
  /** The signed-in user's technician listing, or null. */
  me(): Promise<TechnicianPrivate | null>;
  register(input: TechnicianInput): Promise<TechnicianPrivate>;
  update(input: TechnicianInput): Promise<TechnicianPrivate>;
  setAvailability(availability: Availability): Promise<void>;
  /** Mark the technician as active now (keeps "available" honest). */
  heartbeat(): Promise<void>;
  documents(): Promise<TechnicianDocument[]>;
  uploadDocument(kind: DocumentKind, file: Blob, fileName: string): Promise<TechnicianDocument>;
  inbox(): Promise<InboxItem[]>;
  jobs(scope: 'active' | 'history'): Promise<RequestListItem[]>;
  job(id: string): Promise<RequestDetail | null>;
  accept(requestId: string): Promise<void>;
  decline(requestId: string): Promise<void>;
  release(requestId: string, reason?: string): Promise<void>;
  cancel(requestId: string, reason: string): Promise<void>;
  advance(requestId: string, status: Extract<RequestStatus, 'en_route' | 'arrived' | 'in_progress'>): Promise<void>;
  saveDiagnosis(requestId: string, diagnosis: string): Promise<void>;
  sendQuote(requestId: string, input: QuoteInput): Promise<void>;
  complete(requestId: string, input: CompleteInput): Promise<void>;
  shareLocation(requestId: string, point: GeoPoint): Promise<void>;
  stats(): Promise<ProStats>;
  /** Called when new requests may be waiting. Implementations may poll. */
  subscribeInbox(onChange: () => void): () => void;
  subscribeJob(requestId: string, onChange: () => void): () => void;
}

/** Phone alerts: which devices the signed-in person wants them on. */
export interface NotificationsPort {
  /** Remember this device (a Web Push subscription) for the signed-in person. */
  saveDevice(device: PushDevice, options: { locale: Locale; userAgent?: string | null }): Promise<void>;
  /** Stop alerts on this device, e.g. before signing out. */
  forgetDevice(endpoint: string): Promise<void>;
}

/** The two apps: ONYX for drivers, ONYX Pro for technicians. */
export type UsedApp = 'driver' | 'pro';

/** What the dashboard counts people with. Nothing here says what they did. */
export interface UsagePort {
  /** The signed-in person used this app today. The first visit also settles which app they signed up on. */
  visit(app: UsedApp): Promise<void>;
  /** This device has the app on its home screen. `device`: a random number, tied to nobody. */
  installed(app: UsedApp, device: string): Promise<void>;
}

export interface AdminTechnicianDetail {
  technician: TechnicianPrivate;
  documents: TechnicianDocument[];
  reviews: Review[];
  performance: TechnicianPerformance | null;
}

export interface AdminPort {
  metrics(): Promise<AdminMetrics>;
  technicians(status?: VerificationStatus | null): Promise<TechnicianPrivate[]>;
  technician(id: string): Promise<AdminTechnicianDetail | null>;
  setVerification(id: string, status: VerificationStatus, note?: string | null): Promise<void>;
  requests(filter?: RequestStatus | 'active' | null): Promise<RequestListItem[]>;
  request(id: string): Promise<RequestDetail | null>;
  cancelRequest(id: string, reason: string): Promise<void>;
  payments(): Promise<Payment[]>;
  settleCommission(paymentId: string): Promise<void>;
  reviews(): Promise<Review[]>;
  performance(): Promise<TechnicianPerformance[]>;

  /** The ONYX team. Owners and admins only. */
  team(): Promise<TeamMember[]>;
  /** Change the level of someone in the team. `limit_reached`: the last owner. */
  setTeamLevel(email: string, level: TeamLevel): Promise<void>;
  /** Returns the code of a private link, shown once. `email_taken`: already in the team; `conflict`: a technician. */
  inviteToTeam(email: string, level: TeamLevel): Promise<string>;
  teamInvites(): Promise<TeamInvite[]>;
  cancelInvite(id: string): Promise<void>;

  /** Customers, technicians and requests, by name, phone, email or code. */
  search(text: string): Promise<AdminSearchResults>;
  removeFromTeam(userId: string): Promise<void>;
}
