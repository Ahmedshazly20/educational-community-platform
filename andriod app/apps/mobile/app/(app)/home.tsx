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
import { useStudentApi } from '../../src/api/api-context';
import { useSessionContext } from '../../src/features/auth/useAuth';
import { computeAccessState, formatCountdown, getFirstName, formatCairoDateTime } from '@thanaweya/student-core';
import { StatusBadge } from '../../src/components/StatusBadge';
import { Card } from '../../src/components/Card';
import { Button } from '../../src/components/Button';
import { AR } from '../../src/i18n/ar';
import { colors, radius, spacing, typography } from '../../src/theme/colors';

export default function HomeScreen() {
  const router = useRouter();
  const api = useStudentApi();
  const { data: session } = useSessionContext();

  const { data: subs = [], refetch: refetchSubs } = useQuery({
    queryKey: ['mySubscriptions'],
    queryFn: () => api.getMySubscriptions(),
  });

  const { data: refData } = useQuery({
    queryKey: ['referenceData'],
    queryFn: () => api.getReferenceData(),
  });

  const { data: exams = [], refetch: refetchExams, isRefetching } = useQuery({
    queryKey: ['myExams'],
    queryFn: () => api.getMyExams(),
    refetchInterval: 30000, // Auto-refresh every 30s per §11.2
  });

  const { data: notifsData, refetch: refetchNotifs } = useQuery({
    queryKey: ['notifications', 1],
    queryFn: () => api.getNotifications(1, 3),
  });

  const { data: results = [] } = useQuery({
    queryKey: ['myResults'],
    queryFn: () => api.getMyResults(),
  });

  const handleRefresh = async () => {
    await Promise.all([refetchSubs(), refetchExams(), refetchNotifs()]);
  };

  const profile = session?.profile;
  const terms = refData?.terms ?? [];
  const access = profile ? computeAccessState(profile, subs, terms) : null;

  const inProgressExam = exams.find((e) => e.phase === 'in_progress');
  const upcomingExams = exams.filter((e) => e.phase === 'upcoming' || e.phase === 'open');

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={handleRefresh}
            colors={[colors.primary.g700]}
          />
        }
      >
        {/* Header with Greeting & Badge */}
        <View style={styles.welcomeSection}>
          <Text style={styles.greeting}>
            {AR.home.greeting(getFirstName(profile?.full_name || ''))}
          </Text>
          {access && (
            <StatusBadge kind={access.kind} text={access.statusBadgeText} />
          )}
        </View>

        {/* Persistent In-Progress Exam Banner */}
        {inProgressExam && (
          <Card style={styles.inProgressCard}>
            <View style={styles.inProgressHeader}>
              <Text style={styles.inProgressBadge}>مفتوح حاليًا</Text>
              <Text style={styles.inProgressTitle}>{AR.home.inProgressExamBanner}</Text>
            </View>
            <Text style={styles.inProgressExamName}>{inProgressExam.title}</Text>
            <Button
              title={AR.home.resumeExamCta}
              variant="primary"
              onPress={() => router.push(`/(app)/exams/${inProgressExam.exam_id}`)}
              style={styles.resumeButton}
            />
          </Card>
        )}

        {/* Expired Subscription Callout */}
        {access?.kind === 'expired' && (
          <Card style={styles.subscribeCard}>
            <Text style={styles.subscribeCardTitle}>{AR.home.subscribeCardTitle}</Text>
            <Text style={styles.subscribeCardSubtitle}>
              {AR.home.subscribeCardSubtitle}
            </Text>
            <Button
              title={AR.access.subscribeCta}
              variant="primary"
              onPress={() => router.push('/(app)/subscribe')}
            />
          </Card>
        )}

        {/* New Approved Results Banner */}
        {results.length > 0 && (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.push('/(app)/results')}
          >
            <Card style={styles.newResultCard}>
              <Text style={styles.newResultTitle}>{AR.home.newResultBanner}</Text>
              <Text style={styles.newResultSub}>
                اضغط هنا للاطلاع على درجاتك وتفاصيل النتائج المعتمدة.
              </Text>
            </Card>
          </TouchableOpacity>
        )}

        {/* Upcoming Exams Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{AR.home.upcomingExams}</Text>
          {upcomingExams.length === 0 ? (
            <Text style={styles.emptyText}>{AR.home.noUpcomingExams}</Text>
          ) : (
            upcomingExams.map((exam) => (
              <Card key={exam.exam_id} style={styles.examCard}>
                <View style={styles.examRow}>
                  <Text style={styles.examTitle}>{exam.title}</Text>
                  <Text style={styles.examSession}>{exam.session_name}</Text>
                </View>
                <Text style={styles.examDate}>
                  {formatCairoDateTime(exam.starts_at)}
                </Text>
                <Button
                  title={exam.phase === 'open' ? AR.exams.startAttempt : 'قريبًا'}
                  variant={exam.phase === 'open' ? 'primary' : 'outline'}
                  disabled={exam.phase !== 'open'}
                  onPress={() => router.push(`/(app)/exams/${exam.exam_id}`)}
                  style={{ marginTop: spacing.md }}
                />
              </Card>
            ))
          )}
        </View>

        {/* Latest Notifications Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRtl}>
            <Text style={styles.sectionTitle}>{AR.home.latestNotifications}</Text>
            <TouchableOpacity onPress={() => router.push('/(app)/notifications')}>
              <Text style={styles.viewAllLink}>عرض الكل</Text>
            </TouchableOpacity>
          </View>

          {(notifsData?.items ?? []).length === 0 ? (
            <Text style={styles.emptyText}>{AR.notifications.empty}</Text>
          ) : (
            notifsData?.items.map((n) => (
              <Card key={n.id} style={styles.notifCard}>
                <Text style={styles.notifTitle}>{n.title}</Text>
                <Text style={styles.notifBody}>{n.body}</Text>
                <Text style={styles.notifDate}>{formatCairoDateTime(n.created_at)}</Text>
              </Card>
            ))
          )}
        </View>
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
  welcomeSection: {
    marginBottom: spacing.base,
    alignItems: 'flex-start',
  },
  greeting: {
    fontSize: typography.fontSize['2xl'],
    fontWeight: '700',
    color: colors.neutral.gray900,
    marginBottom: spacing.xs,
  },
  inProgressCard: {
    backgroundColor: '#fff7ed',
    borderColor: '#fed7aa',
    borderWidth: 1.5,
  },
  inProgressHeader: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  inProgressBadge: {
    backgroundColor: '#ea580c',
    color: colors.neutral.white,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
    fontSize: 10,
    fontWeight: '700',
  },
  inProgressTitle: {
    fontSize: typography.fontSize.base,
    fontWeight: '700',
    color: '#9a3412',
  },
  inProgressExamName: {
    fontSize: typography.fontSize.sm,
    color: colors.neutral.gray700,
    marginBottom: spacing.md,
    textAlign: 'right',
  },
  resumeButton: {
    backgroundColor: '#ea580c',
  },
  subscribeCard: {
    backgroundColor: colors.primary.g50,
    borderColor: colors.primary.g300,
    padding: spacing.xl,
  },
  subscribeCardTitle: {
    fontSize: typography.fontSize.lg,
    fontWeight: '700',
    color: colors.primary.g900,
    marginBottom: spacing.xs,
    textAlign: 'right',
  },
  subscribeCardSubtitle: {
    fontSize: typography.fontSize.sm,
    color: colors.primary.g800,
    lineHeight: 22,
    marginBottom: spacing.base,
    textAlign: 'right',
  },
  newResultCard: {
    backgroundColor: colors.status.successBg,
    borderColor: colors.status.successBorder,
  },
  newResultTitle: {
    fontSize: typography.fontSize.base,
    fontWeight: '700',
    color: colors.status.successText,
    marginBottom: spacing.xs,
    textAlign: 'right',
  },
  newResultSub: {
    fontSize: typography.fontSize.xs,
    color: colors.neutral.gray700,
    textAlign: 'right',
  },
  section: {
    marginVertical: spacing.md,
  },
  sectionHeaderRtl: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    fontSize: typography.fontSize.lg,
    fontWeight: '700',
    color: colors.neutral.gray900,
    textAlign: 'right',
    marginBottom: spacing.xs,
  },
  viewAllLink: {
    color: colors.primary.g700,
    fontSize: typography.fontSize.sm,
    fontWeight: '600',
  },
  emptyText: {
    fontSize: typography.fontSize.sm,
    color: colors.neutral.gray400,
    textAlign: 'right',
    paddingVertical: spacing.sm,
  },
  examCard: {
    marginBottom: spacing.sm,
  },
  examRow: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  examTitle: {
    fontSize: typography.fontSize.base,
    fontWeight: '700',
    color: colors.neutral.gray900,
  },
  examSession: {
    fontSize: typography.fontSize.xs,
    color: colors.primary.g700,
    fontWeight: '600',
  },
  examDate: {
    fontSize: typography.fontSize.xs,
    color: colors.neutral.gray500,
    textAlign: 'right',
  },
  notifCard: {
    marginBottom: spacing.xs,
    padding: spacing.md,
  },
  notifTitle: {
    fontSize: typography.fontSize.sm,
    fontWeight: '700',
    color: colors.neutral.gray900,
    marginBottom: spacing.xs,
    textAlign: 'right',
  },
  notifBody: {
    fontSize: typography.fontSize.xs,
    color: colors.neutral.gray600,
    lineHeight: 18,
    marginBottom: spacing.xs,
    textAlign: 'right',
  },
  notifDate: {
    fontSize: 10,
    color: colors.neutral.gray400,
    textAlign: 'left',
  },
});
