import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  FileText,
  Smartphone,
  X,
} from 'lucide-react';
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  PageLoader,
  PaywallPanel,
} from '../../components/ui/Primitives';
import { useStudentApi } from '../../data/api-provider';
import type { LessonItem, ProgressStatus } from '../../data/client';
import { queryKeys } from '../../data/query-keys';
import {
  useAccessState,
  useReferenceData,
  useSessionContext,
} from '../../features/auth/use-session';
import { QuickQuestionsWidget } from '../../features/learning/QuickQuestionsWidget';
import { AR } from '../../i18n/ar';
import { hasTermAccess } from '../../lib/access';
import { APP_CONFIG } from '../../lib/config';
import { sanitizeRichHtml } from '../../lib/sanitize';

export function LessonViewerPage() {
  const { lessonId = '' } = useParams();
  const api = useStudentApi();
  const queryClient = useQueryClient();
  const sessionQuery = useSessionContext();
  const refQuery = useReferenceData();
  const { access } = useAccessState();
  const profile = sessionQuery.data?.profile;

  const [activeIndex, setActiveIndex] = useState(0);
  const [zoomedImgSrc, setZoomedImgSrc] = useState<string | null>(null);
  const [optimisticProgress, setOptimisticProgress] = useState<Record<string, ProgressStatus>>({});

  const detailQuery = useQuery({
    queryKey: queryKeys.lessonDetail(lessonId),
    queryFn: () => api.getLessonDetails(lessonId),
    enabled: Boolean(lessonId && profile),
  });

  const progressQuery = useQuery({
    queryKey: queryKeys.itemProgress,
    queryFn: () => api.getItemProgress(),
    enabled: Boolean(profile),
  });

  const coursesMapQuery = useQuery({
    queryKey: queryKeys.coursesMap,
    queryFn: () => api.getAllCoursesMap(),
    enabled: Boolean(profile),
  });

  const lesson = detailQuery.data?.lesson ?? null;
  const items = detailQuery.data?.items ?? [];
  const safeIndex = Math.min(activeIndex, Math.max(0, items.length - 1));
  const currentItem: LessonItem | null = items[safeIndex] ?? null;

  const progressByItemId = useMemo(() => {
    const map: Record<string, ProgressStatus> = {};
    for (const p of progressQuery.data ?? []) {
      map[p.item_id] = p.status;
    }
    for (const [id, st] of Object.entries(optimisticProgress)) {
      if (map[id] !== 'completed') {
        map[id] = st;
      }
    }
    return map;
  }, [progressQuery.data, optimisticProgress]);

  const markProgress = async (itemId: string, status: ProgressStatus) => {
    const current = progressByItemId[itemId];
    if (current === 'completed') return;
    if (current === 'opened' && status === 'opened') return;

    setOptimisticProgress((prev) => ({
      ...prev,
      [itemId]: prev[itemId] === 'completed' ? 'completed' : status,
    }));
    try {
      await api.markItemProgress(itemId, status);
      await queryClient.invalidateQueries({ queryKey: queryKeys.itemProgress });
      if (profile?.track_id) {
        await queryClient.invalidateQueries({
          queryKey: queryKeys.courseTermSummary(profile.track_id),
        });
      }
    } catch {
      // Reconcile silently on error
    }
  };

  // Mark item 'opened' on first view
  useEffect(() => {
    if (currentItem) {
      void markProgress(currentItem.id, 'opened');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentItem?.id]);

  // Reset index when lesson changes
  useEffect(() => {
    setActiveIndex(0);
  }, [lessonId]);

  const sanitizedArticleHtml = useMemo(() => {
    if (!currentItem || currentItem.item_type !== 'article' || !currentItem.body_html) {
      return '';
    }
    return sanitizeRichHtml(currentItem.body_html);
  }, [currentItem]);

  if (detailQuery.isLoading || refQuery.isLoading) {
    return <PageLoader />;
  }

  if (detailQuery.isError) {
    return <ErrorBanner error={detailQuery.error} onRetry={() => void detailQuery.refetch()} />;
  }

  // If lesson unreadable: check if student lost access (expired) vs not found
  if (!lesson) {
    const anyOpenTerm = refQuery.data?.terms.some((t) => hasTermAccess(access, t.id));
    if (!anyOpenTerm && refQuery.data?.terms[0]) {
      return (
        <PaywallPanel
          termId={refQuery.data.terms[0].id}
          termName={refQuery.data.terms[0].name_ar}
          priceEgp={null}
        />
      );
    }
    return (
      <EmptyState
        title={AR.lesson.notFound}
        actionLabel={AR.home.startStudyingBtn}
        actionTo="/app/courses"
      />
    );
  }

  const termName =
    refQuery.data?.terms.find((t) => t.id === lesson.term_id)?.name_ar ?? '';
  const courseName = coursesMapQuery.data?.[lesson.course_id]?.name_ar ?? '';
  const completedCount = items.filter((i) => progressByItemId[i.id] === 'completed').length;
  const lessonPct = items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header & Breadcrumb */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
          <Link to="/app/courses" className="hover:text-[#187750]">
            {AR.lesson.breadcrumbCourses}
          </Link>
          <span aria-hidden="true">›</span>
          <Link
            to={`/app/courses/${encodeURIComponent(lesson.course_id)}?term=${encodeURIComponent(lesson.term_id)}`}
            className="hover:text-[#187750]"
          >
            {courseName || 'المادة'}
          </Link>
          {termName ? (
            <>
              <span aria-hidden="true">›</span>
              <span>{termName}</span>
            </>
          ) : null}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{lesson.title}</h1>
            {lesson.summary ? <p className="mt-1 text-sm text-slate-600">{lesson.summary}</p> : null}
          </div>
          <div className="w-full sm:w-56">
            <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
              <span>تقدم الدرس</span>
              <span>{lessonPct}%</span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-[#187750] transition-all"
                style={{ width: `${lessonPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Item Stepper */}
      {items.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {items.map((item, idx) => {
            const isSelected = idx === safeIndex;
            const isDone = progressByItemId[item.id] === 'completed';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                  isSelected
                    ? 'border-[#187750] bg-[#187750] text-white'
                    : isDone
                      ? 'border-[#187750]/30 bg-[#F3FAF6] text-[#125C3E]'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {isDone ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : null}
                <span>
                  {idx + 1}. {item.title}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}

      {/* Current Item Viewer */}
      {currentItem ? (
        <>
          {currentItem.item_type === 'article' ? (
            <Card className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <h2 className="text-xl font-bold text-slate-900">{currentItem.title}</h2>
                {progressByItemId[currentItem.id] === 'completed' ? (
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#187750]">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{AR.lesson.completedBadge}</span>
                  </span>
                ) : null}
              </div>

              <div
                className="prose-arabic"
                onClick={(e) => {
                  const target = e.target as HTMLElement;
                  if (target.tagName === 'IMG') {
                    const src = (target as HTMLImageElement).getAttribute('src');
                    if (src) setZoomedImgSrc(src);
                  }
                }}
                dangerouslySetInnerHTML={{ __html: sanitizedArticleHtml }}
              />

              <div className="flex justify-end border-t border-slate-100 pt-4">
                <Button
                  variant={
                    progressByItemId[currentItem.id] === 'completed' ? 'secondary' : 'primary'
                  }
                  disabled={progressByItemId[currentItem.id] === 'completed'}
                  onClick={() => void markProgress(currentItem.id, 'completed')}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    {progressByItemId[currentItem.id] === 'completed'
                      ? AR.lesson.completedBadge
                      : AR.lesson.markCompleted}
                  </span>
                </Button>
              </div>
            </Card>
          ) : null}

          {currentItem.item_type === 'link' && currentItem.android_only ? (
            <Card className="border-slate-200 bg-slate-50 py-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#187750] border border-slate-200">
                <Smartphone className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-lg font-bold text-slate-900">{currentItem.title}</h2>
              <p className="mt-2 font-semibold text-slate-800">{AR.lesson.androidOnlyTitle}</p>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
                {AR.lesson.androidOnlyBody}
              </p>
              {/* SECURITY/UX RULE: Never render, open, or expose currentItem.link_url on web when android_only=true */}
              <div className="mt-5">
                <a
                  href={APP_CONFIG.androidAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#187750] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#125C3E]"
                >
                  <span>{AR.lesson.downloadAppBtn}</span>
                  <ExternalLink className="h-4 w-4" />
                </a>
              </div>
            </Card>
          ) : null}

          {currentItem.item_type === 'link' &&
          !currentItem.android_only &&
          currentItem.link_kind === 'document' &&
          currentItem.link_url ? (
            <Card className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F3FAF6] text-[#187750]">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{currentItem.title}</h2>
                  <p className="text-xs text-slate-500">مستند تعليمي خارجي</p>
                </div>
              </div>

              <a
                href={currentItem.link_url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => void markProgress(currentItem.id, 'completed')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#187750] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#125C3E]"
              >
                <span>{AR.lesson.openDocument}</span>
                <ExternalLink className="h-4 w-4" />
              </a>
            </Card>
          ) : null}

          {currentItem.item_type === 'quick_questions' ? (
            <QuickQuestionsWidget
              itemId={currentItem.id}
              termId={lesson.term_id}
              onAllAnswered={() => void markProgress(currentItem.id, 'completed')}
            />
          ) : null}

          {/* Previous / Next Navigation */}
          <div className="flex items-center justify-between pt-2">
            <Button
              variant="outline"
              disabled={safeIndex === 0}
              onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
            >
              <ArrowRight className="h-4 w-4" />
              <span>{AR.lesson.prevItem}</span>
            </Button>
            <Button
              variant="outline"
              disabled={safeIndex >= items.length - 1}
              onClick={() => setActiveIndex((i) => Math.min(items.length - 1, i + 1))}
            >
              <span>{AR.lesson.nextItem}</span>
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </div>
        </>
      ) : (
        <EmptyState title="لا توجد عناصر منشورة في هذا الدرس بعد" />
      )}

      {/* Image Zoom Lightbox */}
      {zoomedImgSrc ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-4"
          onClick={() => setZoomedImgSrc(null)}
        >
          <button
            type="button"
            aria-label={AR.common.close}
            onClick={() => setZoomedImgSrc(null)}
            className="absolute left-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={zoomedImgSrc}
            alt="عرض الصورة مكبرة"
            referrerPolicy="no-referrer"
            className="max-h-[90vh] max-w-full rounded-xl bg-white"
          />
        </div>
      ) : null}
    </div>
  );
}
