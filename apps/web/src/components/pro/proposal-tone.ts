import type { ProposalStatus } from '@onyx/core';
import type { Tone } from '../ui/bits';

export const PROPOSAL_TONE: Record<ProposalStatus, Tone> = { submitted: 'neutral', shortlisted: 'blue', accepted: 'ok', declined: 'danger', withdrawn: 'neutral' };
