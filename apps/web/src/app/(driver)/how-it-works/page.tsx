import { pageMeta } from '@/server/seo';
import { Faq, HowItWorks } from '@/components/landing/how-it-works';

export const generateMetadata = () => pageMeta('how');

export default function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-[1240px] space-y-20 px-4 pt-10 sm:px-6 sm:pt-16">
      <HowItWorks heading="h1" />
      <Faq />
    </div>
  );
}
