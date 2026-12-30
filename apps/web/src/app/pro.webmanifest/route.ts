import { appManifest } from '@/server/manifest';

/** ONYX Pro without an address of its own (local work, previews): an app limited to /pro. */
export function GET() {
  return Response.json(appManifest('pro', '/pro'), { headers: { 'Content-Type': 'application/manifest+json' } });
}
