import { useMutation } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { router } from 'expo-router';

import { getApiErrorMessage } from '@/services/api';
import { loginWithGoogle } from '@/services/google-auth';
import { useAuthStore } from '@/stores/auth-store';

export function useGoogleAuth() {
  const setSession = useAuthStore((state) => state.setSession);
  const mutation = useMutation({
    mutationFn: loginWithGoogle,
    onSuccess: async (data) => {
      if (!data) return;
      await setSession(data.token, data.user);
      router.replace('/(tabs)');
    },
  });

  const errorMessage = mutation.isError
    ? !isAxiosError(mutation.error) && mutation.error instanceof Error
      ? mutation.error.message
      : getApiErrorMessage(mutation.error)
    : null;

  return { ...mutation, errorMessage };
}
