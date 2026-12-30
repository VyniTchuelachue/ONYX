import { appForHost } from '@/lib/served-app';
import { appManifest } from '@/server/manifest';

/** The app this address serves: ONYX, or ONYX Pro on its own address. */
export function GET(req: Request) {
  return Response.json(appManifest(appForHost(req.headers.get('host'))), { headers: { 'Content-Type': 'application/manifest+json' } });
}
