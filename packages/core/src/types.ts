import type {
  Availability,
  CorridorId,
  DocumentKind,
  IssueCategory,
  JobStatus,
  JobTiming,
  Locale,
  PaymentMethod,
  PaymentStatus,
  ProposalStart,
  ProposalStatus,
  QuoteItemKind,
  QuoteStatus,
  RequestSource,
  RequestStatus,
  ReviewTag,
  ServiceTierId,
  Specialty,
  UrgencyLevel,
  TeamLevel,
  UserRole,
  VehicleType,
  VerificationStatus,
} from './constants';
import type { VisitPage, VisitSource } from './domain/visits';

/** ISO-8601 timestamp string. */
export type Timestamp = string;

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface Vehicle {
  type: VehicleType;
  make?: string | null;
  model?: string | null;
  year?: number | null;
  plate?: string | null;
  color?: string | null;
}

export interface Profile {
  id: string;
  role: UserRole;
  /** Set for the ONYX team only (role `admin`). */
  teamLevel: TeamLevel | null;
  fullName: string;
  email: string | null;
  phone: string | null;
  locale: Locale;
  defaultVehicle: Vehicle | null;
  createdAt: Timestamp;
}

/** Public directory entry. Only verified technicians are listed to drivers. */
export interface Technician {
  id: string;
  businessName: string;
  ownerName: string;
  bio: string | null;
  /** Null only on the listing of a technician who deleted their account. */
  phone: string | null;
  whatsapp: string | null;
  specialties: Specialty[];
  vehicleTypes: VehicleType[];
  location: GeoPoint;
  address: string | null;
  area: string;
  city: string;
  corridors: CorridorId[];
  serviceRadiusKm: number;
  mobileService: boolean;
  hasTowTruck: boolean;
  openingHours: string | null;
  yearsExperience: number | null;
  photoUrl: string | null;
  verificationStatus: VerificationStatus;
  availability: Availability;
  availabilityUpdatedAt: Timestamp;
  lastSeenAt: Timestamp | null;
  ratingAvg: number;
  ratingCount: number;
  jobsCompleted: number;
  avgResponseMinutes: number | null;
  createdAt: Timestamp;
}

export interface TechnicianWithDistance extends Technician {
  distanceKm: number;
}

/** What the technician themself and admins can see. */
export interface TechnicianPrivate extends Technician {
  userId: string | null;
  verificationNote: string | null;
  verifiedAt: Timestamp | null;
}

export interface TechnicianDocument {
  id: string;
  technicianId: string;
  kind: DocumentKind;
  fileName: string;
  storagePath: string;
  /** Short-lived URL to view the file, when available. */
  url: string | null;
  createdAt: Timestamp;
}

export interface ServiceRequest {
  id: string;
  code: string;
  /** Null once the driver has deleted their account (the completed job stays, anonymised). */
  driverId: string | null;
  contactName: string;
  contactPhone: string | null;
  requestedTechnicianId: string | null;
  technicianId: string | null;
  status: RequestStatus;
  source: RequestSource;
  /** Title of the job post or service it was hired from. Null for urgent requests. */
  title: string | null;
  /** Price agreed when hiring, in XAF. Null when the price is quoted on site. */
  agreedPrice: number | null;
  jobPostId: string | null;
  serviceId: string | null;
  category: IssueCategory;
  description: string;
  urgency: UrgencyLevel;
  aiSummary: string | null;
  vehicle: Vehicle;
  location: GeoPoint;
  landmark: string;
  placeLabel: string | null;
  diagnosis: string | null;
  technicianLocation: (GeoPoint & { at: Timestamp }) | null;
  createdAt: Timestamp;
  acceptedAt: Timestamp | null;
  enRouteAt: Timestamp | null;
  arrivedAt: Timestamp | null;
  startedAt: Timestamp | null;
  completedAt: Timestamp | null;
  cancelledAt: Timestamp | null;
  cancelReason: string | null;
  cancelledBy: UserRole | null;
  updatedAt: Timestamp;
}

export const REQUEST_EVENT_TYPES = [
  'created',
  'hired',
  'accepted',
  'declined',
  'released',
  'en_route',
  'arrived',
  'diagnosis',
  'quote_sent',
  'quote_accepted',
  'quote_declined',
  'started',
  'completed',
  'cancelled',
  'reviewed',
] as const;
export type RequestEventType = (typeof REQUEST_EVENT_TYPES)[number];

export interface RequestEvent {
  id: string;
  requestId: string;
  type: RequestEventType;
  actorRole: UserRole | null;
  message: string | null;
  data: Record<string, unknown> | null;
  createdAt: Timestamp;
}

export interface QuoteItem {
  label: string;
  kind: QuoteItemKind;
  quantity: number;
  /** Unit price in XAF (integer). */
  unitPrice: number;
}

export interface Quote {
  id: string;
  requestId: string;
  technicianId: string;
  items: QuoteItem[];
  /** Total in XAF, always computed server-side. */
  total: number;
  note: string | null;
  status: QuoteStatus;
  createdAt: Timestamp;
  respondedAt: Timestamp | null;
}

export interface Review {
  id: string;
  requestId: string;
  technicianId: string;
  reviewerName: string;
  rating: number;
  comment: string | null;
  tags: ReviewTag[];
  createdAt: Timestamp;
}

export interface Payment {
  id: string;
  requestId: string;
  requestCode: string | null;
  quoteId: string | null;
  technicianId: string;
  technicianName: string | null;
  amount: number;
  commission: number;
  method: PaymentMethod;
  status: PaymentStatus;
  paidAt: Timestamp | null;
  commissionSettledAt: Timestamp | null;
  createdAt: Timestamp;
}

/** A request in a list, with the few joined fields lists need. */
export interface RequestListItem extends ServiceRequest {
  technicianName: string | null;
  technicianPhone: string | null;
  acceptedTotal: number | null;
}

export interface RequestDetail {
  request: ServiceRequest;
  technician: Technician | null;
  requestedTechnician: Technician | null;
  quotes: Quote[];
  events: RequestEvent[];
  review: Review | null;
  payment: Payment | null;
}

/**
 * A request offered to a technician before acceptance. Contact details and the exact
 * position are withheld until the technician accepts.
 */
export interface InboxItem {
  id: string;
  code: string;
  category: IssueCategory;
  description: string;
  urgency: UrgencyLevel;
  aiSummary: string | null;
  vehicle: Vehicle;
  placeLabel: string | null;
  approxLocation: GeoPoint;
  distanceKm: number;
  isDirect: boolean;
  /** Set when a fixed-price service was ordered. */
  title: string | null;
  agreedPrice: number | null;
  createdAt: Timestamp;
}

export interface ProStats {
  activeJobs: number;
  jobsThisMonth: number;
  revenueThisMonth: number;
  commissionDue: number;
  jobsCompleted: number;
  ratingAvg: number;
  ratingCount: number;
  avgResponseMinutes: number | null;
}

export interface DailyCount {
  /** YYYY-MM-DD in Douala time. */
  date: string;
  created: number;
  completed: number;
  cancelled: number;
}

/** Who signs up, comes back and installs. The ONYX team itself is never counted. */
export interface Periods {
  today: number;
  last7d: number;
  last30d: number;
}

export interface PeopleCounts {
  /** Accounts opened on ONYX, by when they were created. `active`: people who came back signed in. */
  customers: Periods & { total: number; active: Periods };
  /** Accounts opened on ONYX Pro, or that became technicians. `unfinished`: no business listing yet. */
  technicians: Periods & { total: number; active: Periods; unfinished: number };
  /** Different people who used either app while signed in. */
  active: Periods;
  /** Devices that put the app on their home screen. Uninstalls can't be known. */
  installs: { driver: number; pro: number; last30d: number };
  /** Both websites. `visitors`: different devices, so someone who comes back counts once per period. */
  traffic: Record<'driver' | 'pro', { visitors: Periods; views: Periods }>;
  /** Over 30 days, both sites together. */
  sources: { source: VisitSource; visitors: number }[];
  /** The 8 most opened pages over 30 days. */
  pages: { app: 'driver' | 'pro'; page: VisitPage; views: number }[];
  /** Sign-ups and visitors of each day, over the last 14 days. */
  daily: { date: string; customers: number; technicians: number; visits: { driver: number; pro: number } }[];
  /** The 8 most recent accounts. */
  latest: { id: string; name: string; app: 'driver' | 'pro'; unfinished: boolean; createdAt: Timestamp }[];
}

export interface AdminMetrics {
  generatedAt: Timestamp;
  requests: {
    today: number;
    last7d: number;
    last30d: number;
    active: number;
    completed30d: number;
    cancelled30d: number;
    /** completed / (completed + cancelled) over 30 days, 0..1 */
    completionRate: number | null;
  };
  avgResponseMinutes: number | null;
  avgArrivalMinutes: number | null;
  rating: {
    avg: number | null;
    count: number;
    /** Share of 4–5 star reviews, 0..1 */
    csat: number | null;
    /** Counts for 1..5 stars. */
    distribution: [number, number, number, number, number];
  };
  /** Null for managers, who don't see money. */
  revenue: {
    gmv30d: number;
    commission30d: number;
    commissionUnsettled: number;
  } | null;
  technicians: {
    verified: number;
    pending: number;
    availableNow: number;
  };
  daily: DailyCount[];
  people: PeopleCounts;
  byCategory: { category: IssueCategory; count: number }[];
}

export interface TechnicianPerformance {
  technicianId: string;
  businessName: string;
  area: string;
  verificationStatus: VerificationStatus;
  jobsCompleted30d: number;
  jobsCancelled30d: number;
  completionRate: number | null;
  avgResponseMinutes: number | null;
  ratingAvg: number;
  ratingCount: number;
  /** Null for managers, who don't see money. */
  revenue30d: number | null;
}

/** An invitation to the ONYX team that has not been used yet. */
export interface TeamInvite {
  id: string;
  email: string;
  level: TeamLevel;
  invitedBy: string | null;
  createdAt: Timestamp;
  expiresAt: Timestamp;
}

export interface AdminSearchResults {
  people: { id: string; fullName: string; email: string | null; phone: string | null; createdAt: Timestamp }[];
  technicians: { id: string; businessName: string; ownerName: string; area: string; photoUrl: string | null; verificationStatus: VerificationStatus }[];
  requests: { id: string; code: string; title: string | null; category: IssueCategory; contactName: string; status: RequestStatus; createdAt: Timestamp }[];
}

export interface TeamMember {
  userId: string;
  fullName: string;
  email: string | null;
  level: TeamLevel;
  /** Who gave them access; null for the first owner. */
  addedBy: string | null;
  addedAt: Timestamp | null;
}

// ── marketplace ──────────────────────────────────────────────────────────────

/** A job a client describes so professionals can send proposals. */
export interface JobPost {
  id: string;
  clientId: string | null;
  /** First name and initial: what professionals see before being hired. */
  clientName: string;
  title: string;
  description: string;
  specialty: Specialty;
  vehicle: Vehicle;
  /** Budget in XAF, or null when the client prefers to compare prices. */
  budget: number | null;
  timing: JobTiming;
  placeLabel: string | null;
  status: JobStatus;
  /** The request created when a professional was hired. */
  requestId: string | null;
  proposalCount: number;
  createdAt: Timestamp;
}

export interface Proposal {
  id: string;
  jobId: string;
  technicianId: string;
  /** Total price for the job, in XAF. */
  price: number;
  start: ProposalStart;
  durationHours: number;
  message: string;
  status: ProposalStatus;
  createdAt: Timestamp;
}

export interface ReceivedProposal extends Proposal {
  technician: Technician;
  distanceKm: number;
}

export interface JobDetail {
  job: JobPost;
  proposals: ReceivedProposal[];
}

/** An open job as professionals see it: no phone number, and only an approximate position. */
export interface JobListing extends JobPost {
  approxLocation: GeoPoint;
  distanceKm: number;
  myProposal: Proposal | null;
}

export interface SentProposal extends Proposal {
  job: JobPost;
}

export interface ServiceTier {
  id: ServiceTierId;
  title: string;
  price: number;
  durationHours: number;
  includes: string[];
}

/** Work a professional sells at a fixed price, in one to three packages. */
export interface ServiceOffer {
  id: string;
  technicianId: string;
  title: string;
  description: string;
  specialty: Specialty;
  tiers: ServiceTier[];
  active: boolean;
  ordersCount: number;
  createdAt: Timestamp;
}

export interface ServiceListing extends ServiceOffer {
  technician: Technician;
  distanceKm: number;
}

export interface Conversation {
  id: string;
  clientName: string;
  technicianId: string;
  technicianName: string;
  technicianPhotoUrl: string | null;
  /** Which side the signed-in person is on. */
  side: 'client' | 'technician';
  lastMessage: string | null;
  lastMessageAt: Timestamp;
  unread: number;
}

export interface Message {
  id: string;
  conversationId: string;
  from: 'client' | 'technician';
  body: string;
  createdAt: Timestamp;
}
