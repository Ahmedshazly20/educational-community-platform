import React, { useEffect } from 'react';
import { Tabs, useRouter } from 'expo-router';
import { Text, View, StyleSheet } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useStudentApi } from '../../src/api/api-context';
import { useSessionContext } from '../../src/features/auth/useAuth';
import { AR } from '../../src/i18n/ar';
import { colors, radius, spacing, typography } from '../../src/theme/colors';

export default function AppLayout() {
  const router = useRouter();
  const api = useStudentApi();
  const { data: session, isLoading } = useSessionContext();

  const { data: unreadCount = 0 } = useQuery({
    queryKey: ['unreadNotificationsCount'],
    queryFn: () => api.getUnreadNotificationsCount(),
    enabled: Boolean(session?.user),
    refetchInterval: 60000, // Poll every 60s per §10.1
  });

  useEffect(() => {
    if (!isLoading && (!session?.user || !session?.profile)) {
      router.replace('/(auth)/landing');
    }
  }, [session, isLoading, router]);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary.g700,
        tabBarInactiveTintColor: colors.neutral.gray400,
        tabBarStyle: styles.tabBar,
        tabBarLabelStyle: styles.tabBarLabel,
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: AR.tabs.home,
          tabBarIcon: ({ color }) => <Text style={[styles.tabIcon, { color }]}>🏠</Text>,
        }}
      />
      <Tabs.Screen
        name="courses"
        options={{
          title: AR.tabs.courses,
          tabBarIcon: ({ color }) => <Text style={[styles.tabIcon, { color }]}>📚</Text>,
        }}
      />
      <Tabs.Screen
        name="exams"
        options={{
          title: AR.tabs.exams,
          tabBarIcon: ({ color }) => <Text style={[styles.tabIcon, { color }]}>📝</Text>,
        }}
      />
      <Tabs.Screen
        name="results"
        options={{
          title: AR.tabs.results,
          tabBarIcon: ({ color }) => <Text style={[styles.tabIcon, { color }]}>📊</Text>,
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: AR.tabs.more,
          tabBarIcon: ({ color }) => (
            <View style={styles.moreIconWrapper}>
              <Text style={[styles.tabIcon, { color }]}>⚙️</Text>
              {unreadCount > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </Text>
                </View>
              )}
            </View>
          ),
        }}
      />

      {/* Hidden subroutes from tab bar */}
      <Tabs.Screen name="subscribe" options={{ href: null }} />
      <Tabs.Screen name="payments" options={{ href: null }} />
      <Tabs.Screen name="notifications" options={{ href: null }} />
      <Tabs.Screen name="profile" options={{ href: null }} />
      <Tabs.Screen name="report" options={{ href: null }} />
      <Tabs.Screen name="lessons/[lessonId]" options={{ href: null }} />
      <Tabs.Screen name="video/[itemId]" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    height: 64,
    backgroundColor: colors.surface.card,
    borderTopWidth: 1,
    borderTopColor: colors.surface.border,
    paddingBottom: spacing.sm,
    paddingTop: spacing.xs,
  },
  tabBarLabel: {
    fontSize: typography.fontSize.xs,
    fontWeight: '600',
  },
  tabIcon: {
    fontSize: 20,
  },
  moreIconWrapper: {
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -8,
    backgroundColor: colors.status.dangerText,
    borderRadius: radius.full,
    minWidth: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 2,
  },
  badgeText: {
    color: colors.neutral.white,
    fontSize: 10,
    fontWeight: '700',
  },
});
