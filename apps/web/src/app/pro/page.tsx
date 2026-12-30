import { ProHome } from '@/components/pro/home';
import { pageMeta } from '@/server/seo';

export const generateMetadata = () => pageMeta('pro');

export default function ProHomePage() {
  return <ProHome />;
}
