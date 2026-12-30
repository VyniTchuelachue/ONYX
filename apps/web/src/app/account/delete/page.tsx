import { pageMeta } from '@/server/seo';
import { DeleteAccountPage } from './view';

// Public page: Google Play asks for a web address where people can delete their account.
export const generateMetadata = () => pageMeta('deletion');

export default function Page() {
  return <DeleteAccountPage />;
}
