import { pageMeta } from '@/server/seo';
import View from './view';

export const generateMetadata = () => pageMeta('services');

export default function ServicesPage() {
  return <View />;
}
