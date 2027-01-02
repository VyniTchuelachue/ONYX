import { useQuery } from '@tanstack/react-query';
import { useBackend } from './backend';

/** What Google Search Console says about the last 28 days (about two days late). */
export type SearchTraffic =
  | { connected: false }
  | {
      connected: true;
      driver: { clicks: number; impressions: number };
      pro: { clicks: number; impressions: number };
      queries: { text: string; clicks: number; impressions: number }[];
    };

export function useSearchTraffic() {
  const backend = useBackend();
  return useQuery({
    queryKey: ['me', 'admin', 'search-traffic'],
    enabled: !!backend,
    staleTime: 60 * 60_000,
    queryFn: async (): Promise<SearchTraffic> => {
      const token = await backend!.auth.getAccessToken();
      const res = await fetch('/api/v1/team/search', { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      if (!res.ok) throw new Error(`search traffic: ${res.status}`);
      return (await res.json()) as SearchTraffic;
    },
  });
}
