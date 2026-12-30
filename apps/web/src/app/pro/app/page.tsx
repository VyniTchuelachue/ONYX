import { GetApp } from '@/components/install/get-app';
import { pageMeta } from '@/server/seo';

export const generateMetadata = () => pageMeta('proApp');

export default function GetOnyxProPage() {
  return <GetApp app="pro" />;
}
