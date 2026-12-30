import { createTranslator } from '@onyx/core';
import { Home } from '@/components/home';
import { StructuredData } from '@/components/structured-data';
import { config } from '@/lib/config';
import { getRequestLocale } from '@/lib/locale-server';
import { driverUrl, pageMeta } from '@/server/seo';

export const generateMetadata = () => pageMeta('home');

export default async function HomePage() {
  const { t } = createTranslator(await getRequestLocale());
  const id = driverUrl('/#onyx');
  return (
    <>
      <StructuredData
        data={{
          '@graph': [
            {
              '@type': 'Organization',
              '@id': id,
              name: 'ONYX',
              url: driverUrl('/'),
              logo: driverUrl('/icons/icon-512.png'),
              description: t('seo.home.description'),
              areaServed: [{ '@type': 'City', name: 'Douala' }, { '@type': 'Country', name: 'Cameroon' }],
              ...(config.supportEmail && { contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', email: config.supportEmail, availableLanguage: ['French', 'English'] } }),
            },
            { '@type': 'WebSite', name: 'ONYX', url: driverUrl('/'), inLanguage: ['fr', 'en'], publisher: { '@id': id } },
          ],
        }}
      />
      <Home />
    </>
  );
}
