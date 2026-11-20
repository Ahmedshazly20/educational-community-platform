import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useStudentApi } from '../../api/api-context';
import type { Profile, SignupInput, StudentSessionContext } from '@thanaweya/student-core';
import { getDeviceId } from '../../platform/device';
import { releasePushToken } from '../../platform/push';
import { APP_ENV } from '../../api/api-context';

export function useSessionContext() {
  const api = useStudentApi();
  return useQuery<StudentSessionContext>({
    queryKey: ['sessionContext'],
    queryFn: () => api.getSessionContext(),
    staleTime: 1000 * 30,
  });
}

export function useAuthActions() {
  const api = useStudentApi();
  const queryClient = useQueryClient();

  const loginMutation = useMutation({
    mutationFn: async ({ phone, password }: { phone: string; password: string }) => {
      const deviceId = await getDeviceId();
      return await api.signIn(phone, password, deviceId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries();
    },
  });

  const signupMutation = useMutation({
    mutationFn: async (
      input: Omit<SignupInput, 'confirm_password' | 'accept_terms'>
    ) => {
      const deviceId = await getDeviceId();
      return await api.signUp({ ...input, device_id: deviceId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries();
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      const claimUrl = `${APP_ENV.supabaseUrl}/functions/v1/claim-push-token`;
      await releasePushToken(claimUrl);
      await api.signOut();
    },
    onSuccess: () => {
      queryClient.clear();
    },
  });

  return {
    login: loginMutation.mutateAsync,
    isLoggingIn: loginMutation.isPending,
    loginError: loginMutation.error,

    signup: signupMutation.mutateAsync,
    isSigningUp: signupMutation.isPending,
    signupError: signupMutation.error,

    logout: logoutMutation.mutateAsync,
    isLoggingOut: logoutMutation.isPending,
  };
}
