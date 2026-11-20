import React, { useEffect } from 'react';
import { Stack, useRouter } from 'expo-router';
import { useSessionContext } from '../../src/features/auth/useAuth';

export default function AuthLayout() {
  const router = useRouter();
  const { data: session, isLoading } = useSessionContext();

  useEffect(() => {
    if (!isLoading && session?.user && session?.profile) {
      router.replace('/(app)/home');
    }
  }, [session, isLoading, router]);

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_left', // RTL correct slide
      }}
    >
      <Stack.Screen name="landing" />
      <Stack.Screen name="login" />
      <Stack.Screen name="signup" />
      <Stack.Screen name="forgot" />
    </Stack>
  );
}
