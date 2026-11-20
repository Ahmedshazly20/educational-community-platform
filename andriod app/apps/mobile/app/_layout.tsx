import React, { useEffect, useState } from 'react';
import { I18nManager, View, Text, StyleSheet, Platform } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import * as Updates from 'expo-updates';
import * as Font from 'expo-font';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { ApiProvider, APP_ENV } from '../src/api/api-context';
import { SessionGuard } from '../src/features/auth/SessionGuard';
import { VersionGate } from '../src/features/version-gate/VersionGate';
import { useNetworkStatus } from '../src/platform/netinfo';
import { setupPushNotifications } from '../src/platform/push';
import { AR } from '../src/i18n/ar';
import { colors, spacing, typography } from '../src/theme/colors';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 1000 * 30,
    },
  },
});

export default function RootLayout() {
  const router = useRouter();
  const [isReady, setIsReady] = useState(false);
  const { isConnected } = useNetworkStatus();

  // 1. Force RTL from first launch on an English-locale device per requirement §5 & A2
  useEffect(() => {
    async function initRtlAndFonts() {
      if (!I18nManager.isRTL) {
        I18nManager.allowRTL(true);
        I18nManager.forceRTL(true);
        try {
          await Updates.reloadAsync();
        } catch {
          // If reload fails (development mode), continue
        }
      }

      try {
        await Font.loadAsync({
          'IBMPlexSansArabic-Regular': require('../assets/fonts/IBMPlexSansArabic-Regular.ttf'),
          'IBMPlexSansArabic-Medium': require('../assets/fonts/IBMPlexSansArabic-Medium.ttf'),
          'IBMPlexSansArabic-SemiBold': require('../assets/fonts/IBMPlexSansArabic-SemiBold.ttf'),
          'IBMPlexSansArabic-Bold': require('../assets/fonts/IBMPlexSansArabic-Bold.ttf'),
        });
      } catch {
        // Font fallback to system
      }

      setIsReady(true);
    }

    initRtlAndFonts();
  }, []);

  // 2. Push Notification listeners (foreground banner & response routing)
  useEffect(() => {
    if (Platform.OS !== 'android') return;

    // Cold-start notification response
    Notifications.getLastNotificationResponseAsync().then((response) => {
      if (response) {
        handleNotificationRouting(response.notification.request.content.data);
      }
    });

    // Foreground / background notification tap listener
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      handleNotificationRouting(response.notification.request.content.data);
    });

    return () => {
      subscription.remove();
    };
  }, [router]);

  const handleNotificationRouting = (data: any) => {
    if (!data) return;
    const kind = data.kind;
    if (kind === 'payment_approved' || kind === 'payment_rejected') {
      router.push('/(app)/payments');
    } else if (kind === 'results_available') {
      router.push('/(app)/results');
    } else {
      router.push('/(app)/notifications');
    }
  };

  if (!isReady) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>{AR.common.loading}</Text>
      </View>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <ApiProvider>
        <VersionGate>
          <SessionGuard>
            <View style={styles.container}>
              {!isConnected && (
                <View style={styles.offlineBanner}>
                  <Text style={styles.offlineText}>{AR.common.offlineBanner}</Text>
                </View>
              )}

              <Stack
                screenOptions={{
                  headerShown: false,
                  animation: 'fade',
                  contentStyle: { backgroundColor: colors.surface.background },
                }}
              >
                <Stack.Screen name="(auth)" />
                <Stack.Screen name="(app)" />
                <Stack.Screen name="legal/terms" />
                <Stack.Screen name="legal/privacy" />
                <Stack.Screen name="+not-found" />
              </Stack>
            </View>
          </SessionGuard>
        </VersionGate>
      </ApiProvider>
    </QueryClientProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surface.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.primary.g700,
  },
  loadingText: {
    color: colors.neutral.white,
    fontSize: typography.fontSize.lg,
    fontWeight: '600',
  },
  offlineBanner: {
    backgroundColor: colors.status.warningBg,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.base,
    borderBottomWidth: 1,
    borderBottomColor: colors.status.warningBorder,
  },
  offlineText: {
    color: colors.status.warningText,
    fontSize: typography.fontSize.xs,
    fontWeight: '600',
    textAlign: 'center',
  },
});
