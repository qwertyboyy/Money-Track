import { MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PropsWithChildren, useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAuthStore } from '@/stores/auth-store';

export function AppProvider({ children }: PropsWithChildren) {
  const token = useAuthStore((state) => state.token);
  return <GestureHandlerRootView style={{ flex: 1 }}><SafeAreaProvider><SessionQueries key={token ?? 'guest'}>{children}</SessionQueries></SafeAreaProvider></GestureHandlerRootView>;
}

function SessionQueries({ children }: PropsWithChildren) {
  const [queryClient] = useState(() => {
    const client = new QueryClient({
      defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
      mutationCache: new MutationCache({ onSuccess: () => { void client.invalidateQueries({ queryKey: ['reminder-items'] }); } }),
    });
    return client;
  });
  useEffect(() => () => { void queryClient.cancelQueries(); queryClient.clear(); }, [queryClient]);
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
