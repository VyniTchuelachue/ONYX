import { config } from './config';
import type { AppKind } from './apps';

const PRO_HOST = config.proUrl ? new URL(config.proUrl).host : null;

/** Which app an address serves. For the server: pages use useServedApp(). */
export const appForHost = (host: string | null | undefined): AppKind => (PRO_HOST && host === PRO_HOST ? 'pro' : 'driver');
