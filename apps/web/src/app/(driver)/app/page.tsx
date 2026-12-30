import { GetApp } from '@/components/install/get-app';
import { pageMeta } from '@/server/seo';

export const generateMetadata = () => pageMeta('app');

export default function GetOnyxPage() {
  return <GetApp app="driver" />;
}
