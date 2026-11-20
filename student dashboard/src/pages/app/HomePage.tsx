import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Award, Bell, BookOpen, Clock } from 'lucide-react';
import {
  Card,
  EmptyState,
  ErrorBanner,
  PageLoader,
} from '../../components/ui/Primitives';
import { useStudentApi } from '../../data/api-provider';
import { queryKeys } from '../../data/query-keys';
import {
  triggerSessionReplacedIfApplicable,
  useAccessState,
  useReferenceData,
  useSessionContext,
} from '../../features/auth/use-session';
import { AR } from '../../i18n/ar';
import { formatCairoDateTime, formatCountdown, getFirstName } from '../../lib/format';
import { ServerClock } from '../../lib/server-clock';

export function HomePage() {
  const api = useStudentApi();
  const sessionQuery = useSessionContext();
  const refQuery = useReferenceData();
  const { access } = useAccessState();
  const profile = sessionQuery.data?.profile;
  const [clock] = useState(() => new ServerClock());
  const [tick, setTick] = useState(0);

  const examsQuery = useQuery({
    queryKey: queryKeys.myExams,
    queryFn: async () => {
      try {
        const rows = await api.getMyExams();
        if (rows[0]?.server_now) clock.sync(rows[0].server_now);
        return rows;
      } catch (err) {
        triggerSessionReplacedIfApplicable(err);
        throw err;
      }
    },
    enabled: Boolean(profile),
  });

  const coursesMapQuery = useQuery({
    queryKey: queryKeys.coursesMap,
    queryFn: () => api.getAllCoursesMap(),
    enabled: Boolean(profile),
  });

  const progressQuery = useQuery({
    queryKey: queryKeys.itemProgress,
    queryFn: () => api.getItemProgress(),
    enabled: Boolean(profile),
  });

  const trackCoursesQuery = useQuery({
    queryKey: queryKeys.trackCourses(profile?.track_id ?? ''),
    queryFn: () => api.getTrackCourses(profile!.track_id),
    enabled: Boolean(profile?.track_id),
  });

  const notificationsQuery = useQuery({
    queryKey: queryKeys.notifications(1),
    queryFn: () => api.getNotifications(1, 5),
    enabled: Boolean(profile),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  // Find a recent lesson to resume
  const latestProgress = progressQuery.data?.[0] ?? null;
  const firstTrackCourse = trackCoursesQuery.data?.[0] ?? null;
  const openTermId =
    refQuery.data?.terms.find((t) => access?.termAccessMap[t.id]?.hasAccess)?.id ??
    refQuery.data?.terms[0]?.id ??
    '';

  const fallbackLessonsQuery = useQuery({
    queryKey: ['home-resume-lessons', firstTrackCourse?.course_id ?? '', openTermId],
    queryFn: () => api.getLessonsForCourseTerm(firstTrackCourse!.course_id, openTermId),
    enabled: Boolean(firstTrackCourse && openTermId && access?.termAccessMap[openTermId]?.hasAccess),
  });

  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  if (!profile) return <PageLoader />;

  const firstName = getFirstName(profile.full_name);
  const nowMs = clock.nowMs();
  const sevenDaysMs = 7 * 86_400_000;

  const upcomingOrLiveExams = (examsQuery.data ?? []).filter((e) => {
    if (e.phase === 'open' || e.phase === 'in_progress') return true;
    if (e.phase === 'upcoming') {
      const diff = new Date(e.starts_at).getTime() - nowMs;
      return diff >= 0 && diff <= sevenDaysMs;
    }
    return false;
  });

  const unreadResultsNotif = (notificationsQuery.data?.items ?? []).find(
    (n) => n.kind === 'results_available' && n.read_at === null
  );

  const latestNotifs = (notificationsQuery.data?.items ?? []).slice(0, 3);
  const resumeLesson = fallbackLessonsQuery.data?.[0] ?? null;
  const coursesMap = coursesMapQuery.data ?? {};

  return (
    <div className="space-y-6" data-tick={tick}>
      {/* Greeting Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            {AR.home.greeting(firstName)}
          </h1>
          {access ? (
            <p className="mt-1 text-sm font-medium text-[#125C3E]">{access.statusBadgeText}</p>
          ) : null}
        </div>
        <Link
          to="/app/courses"
          className="inline-flex min-h-[44px] items-center justify-center gap-2 self-start rounded-xl bg-[#187750] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#125C3E]"
        >
          <BookOpen className="h-4 w-4" />
          <span>{AR.home.startStudyingBtn}</span>
        </Link>
      </div>

      {/* Expired Subscription Prominent CTA */}
      {access?.kind === 'expired' ? (
        <Card className="border-[#187750]/30 bg-[#F3FAF6]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">{AR.home.expiredCtaTitle}</h2>
              <p className="mt-1 text-sm text-slate-700">{AR.home.expiredCtaBody}</p>
            </div>
            <Link
              to="/app/subscribe"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-[#187750] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#125C3E]"
            >
              {AR.access.paywallCta}
            </Link>
          </div>
        </Card>
      ) : null}

      {/* New Results Available Banner */}
      {unreadResultsNotif ? (
        <Card className="border-emerald-300 bg-emerald-50">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <Award className="h-5 w-5 shrink-0 text-[#187750]" />
              <div>
                <p className="font-bold text-slate-900">{AR.home.newResultsBannerTitle}</p>
                <p className="text-sm text-slate-700">{unreadResultsNotif.title}</p>
              </div>
            </div>
            <Link
              to="/app/results"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-[#187750] px-5 py-2 text-sm font-semibold text-white hover:bg-[#125C3E]"
            >
              {AR.home.newResultsBannerBtn}
            </Link>
          </div>
        </Card>
      ) : null}

      {/* Main 2-column dashboard grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Upcoming / Live Exams */}
        <div className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">{AR.home.upcomingExamsTitle}</h2>
            <Link to="/app/exams" className="text-sm font-medium text-[#187750] hover:underline">
              كل الامتحانات
            </Link>
          </div>

          {examsQuery.isLoading ? (
            <PageLoader />
          ) : examsQuery.isError ? (
            <ErrorBanner error={examsQuery.error} onRetry={() => void examsQuery.refetch()} />
          ) : upcomingOrLiveExams.length === 0 ? (
            <EmptyState
              title={AR.home.noUpcomingExams}
              actionLabel={AR.nav.exams}
              actionTo="/app/exams"
            />
          ) : (
            <div className="space-y-3">
              {upcomingOrLiveExams.map((exam) => {
                const targetIso = exam.phase === 'upcoming' ? exam.starts_at : exam.ends_at;
                const remainingMs = clock.getMsUntil(targetIso);
                const courseName = coursesMap[exam.course_id]?.name_ar ?? 'مادة دراسية';

                return (
                  <Card key={exam.exam_id}>
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-xs text-slate-500">
                          {courseName} · {exam.session_name}
                        </p>
                        <h3 className="mt-1 text-base font-bold text-slate-900">{exam.title}</h3>
                        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-600 tabular-nums">
                          <span>{formatCairoDateTime(exam.starts_at)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{AR.exams.durationLabel(exam.duration_minutes)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-[#187750]">
                            <Clock className="h-3.5 w-3.5" />
                            <span>
                              {exam.phase === 'upcoming' ? AR.exams.startsIn : AR.exams.endsIn}{' '}
                              {formatCountdown(remainingMs)}
                            </span>
                          </span>
                        </div>
                      </div>

                      {!exam.has_access ? (
                        <Link
                          to={`/app/subscribe?term=${encodeURIComponent(exam.term_id)}`}
                          className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl border border-[#187750] px-4 py-2 text-sm font-semibold text-[#187750] hover:bg-[#F3FAF6]"
                        >
                          {AR.access.paywallCta}
                        </Link>
                      ) : exam.phase === 'open' || exam.phase === 'in_progress' ? (
                        <Link
                          to={`/app/exams/${encodeURIComponent(exam.exam_id)}`}
                          className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-[#187750] px-5 py-2 text-sm font-semibold text-white hover:bg-[#125C3E]"
                        >
                          {exam.phase === 'in_progress' ? AR.exams.resumeExam : AR.exams.startExam}
                        </Link>
                      ) : null}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {/* Continue Learning */}
          <div className="pt-2">
            <h2 className="mb-3 text-lg font-bold text-slate-900">
              {AR.home.continueLearningTitle}
            </h2>
            {resumeLesson ? (
              <Card>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs text-slate-500">
                      {firstTrackCourse?.course.name_ar} ·{' '}
                      {latestProgress ? 'آخر نشاط مسجل' : 'ابدأ من هنا'}
                    </p>
                    <h3 className="mt-1 text-base font-bold text-slate-900">
                      {resumeLesson.title}
                    </h3>
                    {resumeLesson.summary ? (
                      <p className="mt-1 text-sm text-slate-600">{resumeLesson.summary}</p>
                    ) : null}
                  </div>
                  <Link
                    to={`/app/lessons/${encodeURIComponent(resumeLesson.id)}`}
                    className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <span>{AR.home.resumeLessonBtn}</span>
                    <ArrowLeft className="h-4 w-4" />
                  </Link>
                </div>
              </Card>
            ) : (
              <EmptyState
                title={AR.home.noContinueLearning}
                actionLabel={AR.home.startStudyingBtn}
                actionTo="/app/courses"
              />
            )}
          </div>
        </div>

        {/* Latest Notifications */}
        <div className="space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">
              {AR.home.latestNotificationsTitle}
            </h2>
            <Link
              to="/app/notifications"
              className="text-sm font-medium text-[#187750] hover:underline"
            >
              {AR.home.allNotificationsLink}
            </Link>
          </div>

          {notificationsQuery.isLoading ? (
            <PageLoader />
          ) : notificationsQuery.isError ? (
            <ErrorBanner
              error={notificationsQuery.error}
              onRetry={() => void notificationsQuery.refetch()}
            />
          ) : latestNotifs.length === 0 ? (
            <EmptyState title={AR.home.noNotifications} />
          ) : (
            <Card className="divide-y divide-slate-100 p-0 sm:p-0">
              {latestNotifs.map((n) => (
                <div
                  key={n.id}
                  className={`p-4 ${n.read_at === null ? 'bg-[#F3FAF6]' : 'bg-white'}`}
                >
                  <div className="flex items-start gap-2.5">
                    <Bell className="mt-0.5 h-4 w-4 shrink-0 text-[#187750]" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900">{n.title}</p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">{n.body}</p>
                      <p className="mt-1.5 text-[11px] text-slate-500 tabular-nums">
                        {formatCairoDateTime(n.created_at)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
              <div className="p-3 text-center">
                <Link
                  to="/app/notifications"
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl text-sm font-semibold text-[#187750] hover:bg-slate-50"
                >
                  {AR.home.allNotificationsLink}
                </Link>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
