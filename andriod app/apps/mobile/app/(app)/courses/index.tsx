import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useStudentApi } from '../../../src/api/api-context';
import { useSessionContext } from '../../../src/features/auth/useAuth';
import { computeAccessState, hasTermAccess } from '@thanaweya/student-core';
import { Card } from '../../../src/components/Card';
import { Header } from '../../../src/components/Header';
import { AR } from '../../../src/i18n/ar';
import { colors, radius, spacing, typography } from '../../../src/theme/colors';

const COURSE_ICONS: Record<string, string> = {
  atom: '⚛️',
  flask: '🧪',
  book: '📖',
  scroll: '📜',
};

export default function CoursesScreen() {
  const router = useRouter();
  const api = useStudentApi();
  const { data: session } = useSessionContext();
  const trackId = session?.profile?.track_id;

  const { data: trackCourses = [], isLoading, refetch } = useQuery({
    queryKey: ['trackCourses', trackId],
    queryFn: () => (trackId ? api.getTrackCourses(trackId) : []),
    enabled: Boolean(trackId),
  });

  const { data: subs = [] } = useQuery({
    queryKey: ['mySubscriptions'],
    queryFn: () => api.getMySubscriptions(),
  });

  const { data: refData } = useQuery({
    queryKey: ['referenceData'],
    queryFn: () => api.getReferenceData(),
  });

  const { data: counts = [] } = useQuery({
    queryKey: ['lessonItemsCount', trackId],
    queryFn: () => (trackId ? api.getLessonItemsCountByCourseTerm(trackId) : []),
    enabled: Boolean(trackId),
  });

  const profile = session?.profile;
  const terms = refData?.terms ?? [];
  const access = profile ? computeAccessState(profile, subs, terms) : null;

  return (
    <SafeAreaView style={styles.container}>
      <Header title={AR.courses.title} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={refetch}
            colors={[colors.primary.g700]}
          />
        }
      >
        {trackCourses.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>{AR.courses.empty}</Text>
          </View>
        ) : (
          trackCourses.map((tc) => {
            const course = tc.course;
            const icon = COURSE_ICONS[course.icon_key] || '📚';

            return (
              <TouchableOpacity
                key={tc.course_id}
                activeOpacity={0.85}
                onPress={() => router.push(`/(app)/courses/${tc.course_id}`)}
              >
                <Card style={styles.courseCard}>
                  <View style={styles.courseHeaderRtl}>
                    <View style={styles.iconBox}>
                      <Text style={styles.iconText}>{icon}</Text>
                    </View>
                    <View style={styles.courseInfo}>
                      <Text style={styles.courseName}>{course.name_ar}</Text>
                    </View>
                  </View>

                  {/* Term Access & Progress Badges */}
                  <View style={styles.termsProgressRow}>
                    {terms.map((term) => {
                      const isTermOpen = access ? hasTermAccess(access, term.id) : false;
                      const termCount = counts.find(
                        (c) => c.course_id === tc.course_id && c.term_id === term.id
                      );
                      const total = termCount?.total_items ?? 0;
                      const completed = termCount?.completed_items ?? 0;

                      return (
                        <View
                          key={term.id}
                          style={[
                            styles.termBadge,
                            !isTermOpen && styles.termBadgeLocked,
                          ]}
                        >
                          <Text style={[styles.termBadgeText, !isTermOpen && styles.termBadgeTextLocked]}>
                            {term.name_ar} {isTermOpen ? `(${completed}/${total})` : '🔒'}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                </Card>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surface.background,
  },
  scrollContent: {
    padding: spacing.base,
  },
  emptyContainer: {
    padding: spacing['2xl'],
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: typography.fontSize.base,
    color: colors.neutral.gray500,
  },
  courseCard: {
    marginBottom: spacing.md,
  },
  courseHeaderRtl: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: spacing.base,
    marginBottom: spacing.md,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.primary.g100,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconText: {
    fontSize: 24,
  },
  courseInfo: {
    flex: 1,
  },
  courseName: {
    fontSize: typography.fontSize.lg,
    fontWeight: '700',
    color: colors.neutral.gray900,
    textAlign: 'right',
  },
  termsProgressRow: {
    flexDirection: 'row-reverse',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  termBadge: {
    backgroundColor: colors.primary.g50,
    borderColor: colors.primary.g200,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
  },
  termBadgeLocked: {
    backgroundColor: colors.neutral.gray100,
    borderColor: colors.neutral.gray300,
  },
  termBadgeText: {
    fontSize: typography.fontSize.xs,
    color: colors.primary.g800,
    fontWeight: '600',
  },
  termBadgeTextLocked: {
    color: colors.neutral.gray500,
  },
});
