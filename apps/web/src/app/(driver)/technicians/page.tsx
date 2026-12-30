import { pageMeta } from '@/server/seo';
import View from './view';

export const generateMetadata = () => pageMeta('technicians');

export default function TechniciansPage() {
  return <View />;
}
