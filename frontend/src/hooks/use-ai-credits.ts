import { useQuery } from '@tanstack/react-query';
import { MONETIZATION_ENABLED } from '@/constants/monetization';
import { getData } from '@/hooks/use-api-data';
import type { AiCredits } from '@/types/api';
import { useAuthStore } from '@/stores/auth-store';
import { useLockStore } from '@/stores/lock-store';

export function useAiCredits() {
  const owner = useAuthStore((state) => state.user?.id);
  const unlocked = useLockStore((state) => state.ready && state.owner === owner && !state.locked && !state.error);
  return useQuery({ queryKey: ['ai-credits', owner], queryFn: () => getData<AiCredits>('/ai/credits'),
    enabled: MONETIZATION_ENABLED && !!owner && unlocked, staleTime: 10000, refetchInterval: 60000 });
}
