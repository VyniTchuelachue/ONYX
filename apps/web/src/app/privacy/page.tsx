import { pageMeta } from '@/server/seo';
import { PrivacyPolicy } from '@/components/legal/privacy-policy';

// Public page: the app stores link to it from ONYX's listing.
export const generateMetadata = () => pageMeta('privacy');

export default function PrivacyPage() {
  return <PrivacyPolicy />;
}
