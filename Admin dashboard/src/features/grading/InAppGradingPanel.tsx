import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
  RefreshCw,
  Save,
} from 'lucide-react';
import { ar } from '../../i18n/ar';
import { api } from '../../data';
import { keys } from '../../data/keys';
import type { EssayGradingRow, GradingProgress } from '../../data/types';
import { gradeEssaySchema } from '../../data/schemas';
import { useNotify } from '../../hooks/useNotify';
import { AppError, getErrorMessage } from '../../lib/errors';
import { parseDecimalInput } from '../../lib/format';
import {
  Button,
  EmptyState,
  ErrorState,
  FieldError,
  SkeletonRows,
  StatusTag,
  Surface,
} from '../../components/ui/Primitives';

interface InAppGradingPanelProps {
  examId: string;
  isApproved: boolean;
}

export function InAppGradingPanel({ examId, isApproved }: InAppGradingPanelProps) {
  const qc = useQueryClient();
  const notify = useNotify();

  const [onlyUngraded, setOnlyUngraded] = React.useState(false);
  const [currentIndex, setCurrentIndex] = React.useState(0);
  const [scoreInput, setScoreInput] = React.useState('');
  const [fieldError, setFieldError] = React.useState<string | null>(null);
  const [retryState, setRetryState] = React.useState<{
    answerId: string;
    score: number;
    moveNext: boolean;
    errorMessage: string;
  } | null>(null);

  const progressQ = useQuery({
    queryKey: keys.grading.progress(examId),
    queryFn: () => api.getGradingProgress(examId),
    enabled: Boolean(examId),
  });

  const essaysQ = useQuery({
    queryKey: keys.grading.essaysForGrading(examId, onlyUngraded),
    queryFn: () => api.listEssaysForGrading(examId, onlyUngraded),
    enabled: Boolean(examId),
  });

  const rows = essaysQ.data ?? [];
  const safeIndex = rows.length > 0 ? Math.min(currentIndex, rows.length - 1) : 0;
  const activeRow = rows[safeIndex] ?? null;

  React.useEffect(() => {
    setCurrentIndex(0);
    setFieldError(null);
    setRetryState(null);
  }, [examId, onlyUngraded]);

  React.useEffect(() => {
    if (activeRow) {
      setScoreInput(activeRow.score !== null ? String(activeRow.score) : '');
      setFieldError(null);
    } else {
      setScoreInput('');
    }
  }, [activeRow?.answer_id, activeRow?.score]);

  const gradeMut = useMutation({
    mutationFn: async (vars: { answerId: string; score: number; moveNext: boolean }) => {
      await api.gradeEssay(vars.answerId, vars.score);
      return vars;
    },
    onMutate: async (vars) => {
      setFieldError(null);
      setRetryState(null);

      await qc.cancelQueries({ queryKey: keys.grading.progress(examId) });
      await qc.cancelQueries({ queryKey: keys.grading.essaysForGrading(examId, false) });
      await qc.cancelQueries({ queryKey: keys.grading.essaysForGrading(examId, true) });

      const prevProgress = qc.getQueryData<GradingProgress>(keys.grading.progress(examId));
      const prevAll = qc.getQueryData<EssayGradingRow[]>(keys.grading.essaysForGrading(examId, false));
      const prevUngraded = qc.getQueryData<EssayGradingRow[]>(keys.grading.essaysForGrading(examId, true));

      const wasUngraded =
        prevAll?.find((r) => r.answer_id === vars.answerId)?.score === null ||
        prevUngraded?.some((r) => r.answer_id === vars.answerId) ||
        false;

      if (prevProgress && wasUngraded) {
        qc.setQueryData<GradingProgress>(keys.grading.progress(examId), {
          total_essays: prevProgress.total_essays,
          graded: Math.min(prevProgress.total_essays, prevProgress.graded + 1),
          ungraded: Math.max(0, prevProgress.ungraded - 1),
        });
      }

      if (prevAll) {
        qc.setQueryData<EssayGradingRow[]>(
          keys.grading.essaysForGrading(examId, false),
          prevAll.map((r) => (r.answer_id === vars.answerId ? { ...r, score: vars.score } : r))
        );
      }

      return { prevProgress, prevAll, prevUngraded };
    },
    onError: (err, vars, ctx) => {
      if (ctx?.prevProgress) {
        qc.setQueryData(keys.grading.progress(examId), ctx.prevProgress);
      }
      if (ctx?.prevAll) {
        qc.setQueryData(keys.grading.essaysForGrading(examId, false), ctx.prevAll);
      }
      if (ctx?.prevUngraded) {
        qc.setQueryData(keys.grading.essaysForGrading(examId, true), ctx.prevUngraded);
      }
      const msg = getErrorMessage(err);
      setRetryState({
        answerId: vars.answerId,
        score: vars.score,
        moveNext: vars.moveNext,
        errorMessage: msg,
      });
      notify.error(err);
    },
    onSuccess: (vars) => {
      setRetryState(null);
      void qc.invalidateQueries({ queryKey: keys.grading.progress(examId) });
      void qc.invalidateQueries({ queryKey: keys.grading.essaysForGrading(examId, false) });
      void qc.invalidateQueries({ queryKey: keys.grading.essaysForGrading(examId, true) });
      void qc.invalidateQueries({ queryKey: keys.grading.essayAnswers(examId) });
      notify.success('تم حفظ الدرجة');
      if (vars.moveNext) {
        if (!onlyUngraded) {
          setCurrentIndex((prev) => (prev + 1 < rows.length ? prev + 1 : prev));
        }
      }
    },
  });

  const handleSave = React.useCallback(
    (moveNext: boolean) => {
      if (!activeRow || isApproved) return;
      const parsedScore = parseDecimalInput(scoreInput);
      const schemaRes = gradeEssaySchema.safeParse({ score: parsedScore ?? NaN });
      if (!schemaRes.success) {
        setFieldError(schemaRes.error.issues[0]?.message ?? ar.errors.INVALID_SCORE);
        return;
      }
      if (schemaRes.data.score > activeRow.max_points) {
        setFieldError(`الدرجة يجب ألا تتجاوز الحد الأقصى (${activeRow.max_points}).`);
        return;
      }
      gradeMut.mutate({
        answerId: activeRow.answer_id,
        score: schemaRes.data.score,
        moveNext,
      });
    },
    [activeRow, gradeMut, isApproved, scoreInput]
  );

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!activeRow || isApproved) return;
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        handleSave(true);
      } else if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        setCurrentIndex((i) => Math.min(rows.length - 1, i + 1));
      } else if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault();
        setCurrentIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeRow, handleSave, isApproved, rows.length]);

  const progress = progressQ.data;
  const pct =
    progress && progress.total_essays > 0
      ? Math.round((progress.graded / progress.total_essays) * 100)
      : 0;

  const isSessionsNotEnded =
    essaysQ.error instanceof AppError && essaysQ.error.code === 'SESSIONS_NOT_ENDED';

  return (
    <div className="space-y-4">
      {/* Progress & Filter Header */}
      <Surface className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-bold text-slate-900">
              {progress
                ? ar.grading.progressSummary
                    .replace('{graded}', String(progress.graded))
                    .replace('{total}', String(progress.total_essays))
                : 'جاري تحميل التقدم...'}
            </span>
            {progress && (
              <StatusTag
                tone={progress.ungraded === 0 ? 'success' : 'warning'}
                label={progress.ungraded === 0 ? 'مكتمل' : `متبقٍ ${progress.ungraded}`}
              />
            )}
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyUngraded}
              onChange={(e) => setOnlyUngraded(e.target.checked)}
            />
            {ar.grading.onlyUngraded}
          </label>
        </div>

        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-g700 transition-all duration-200"
            style={{ width: `${pct}%` }}
          />
        </div>
      </Surface>

      {isApproved && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-900">
          <Lock className="h-4 w-4 shrink-0" />
          <span>{ar.grading.resultsApprovedReadOnly}</span>
        </div>
      )}

      {isSessionsNotEnded ? (
        <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm font-bold text-amber-900">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-700" />
          <span>{ar.grading.sessionsNotEndedBanner}</span>
        </div>
      ) : essaysQ.isLoading ? (
        <SkeletonRows rows={4} />
      ) : essaysQ.error ? (
        <ErrorState error={essaysQ.error} onRetry={() => essaysQ.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          title={
            onlyUngraded
              ? 'تم تصحيح جميع الإجابات المقالية لهذا الامتحان.'
              : 'لا توجد إجابات مقالية مسجلة لهذا الامتحان.'
          }
        />
      ) : activeRow ? (
        <div className="space-y-4">
          <Surface className="space-y-5">
            {/* Anonymous Card Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-slate-900 px-3 py-1 font-mono text-xs font-bold text-white">
                  {activeRow.answer_code}
                </span>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold text-slate-800">
                  سؤال #{activeRow.question_position}
                </span>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold text-slate-700">
                  الدرجة القصوى: {activeRow.max_points}
                </span>
                {activeRow.score !== null ? (
                  <StatusTag
                    tone="success"
                    label={`مصحّحة (${activeRow.score} / ${activeRow.max_points})`}
                  />
                ) : (
                  <StatusTag tone="warning" label="بانتظار التصحيح" />
                )}
              </div>

              <span className="font-mono text-xs font-semibold tabular-nums text-slate-500">
                {safeIndex + 1} / {rows.length}
              </span>
            </div>

            {/* Question Prompt */}
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-500">نص السؤال</p>
              <p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm font-medium text-slate-900">
                {activeRow.question_text}
              </p>
            </div>

            {/* Student Anonymous Answer */}
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-500">إجابة الطالب (مجهولة الهوية)</p>
              <div
                dir="rtl"
                className="min-h-[120px] whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-4 text-sm leading-7 text-slate-900"
              >
                {activeRow.answer_text || '— لا توجد إجابة مكتوبة —'}
              </div>
            </div>

            {/* Retry Banner on Mutation Failure */}
            {retryState && retryState.answerId === activeRow.answer_id && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900">
                <span>تعذر حفظ الدرجة: {retryState.errorMessage}</span>
                <Button
                  size="sm"
                  variant="secondary"
                  loading={gradeMut.isPending}
                  onClick={() =>
                    gradeMut.mutate({
                      answerId: retryState.answerId,
                      score: retryState.score,
                      moveNext: retryState.moveNext,
                    })
                  }
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  إعادة المحاولة
                </Button>
              </div>
            )}

            {/* Grading Controls */}
            <div className="flex flex-wrap items-end justify-between gap-4 border-t border-slate-200 pt-4">
              <div className="space-y-1">
                <label
                  htmlFor="in-app-score-input"
                  className="block text-xs font-semibold text-slate-700"
                >
                  الدرجة (من 0 إلى {activeRow.max_points}، خطوة 0.25)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="in-app-score-input"
                    type="text"
                    inputMode="decimal"
                    disabled={isApproved}
                    value={scoreInput}
                    onChange={(e) => {
                      setScoreInput(e.target.value);
                      setFieldError(null);
                    }}
                    placeholder="0"
                    className="w-32 rounded-lg border border-slate-300 px-3 py-2 font-mono text-base font-bold tabular-nums disabled:bg-slate-100"
                  />
                  <span className="font-mono text-sm text-slate-500">/ {activeRow.max_points}</span>
                </div>
                <FieldError message={fieldError ?? undefined} />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={safeIndex === 0}
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                >
                  <ChevronRight className="h-4 w-4" />
                  السابق
                </Button>
                <Button
                  variant="secondary"
                  disabled={isApproved}
                  loading={gradeMut.isPending}
                  onClick={() => handleSave(false)}
                >
                  <Save className="h-4 w-4" />
                  {ar.app.save}
                </Button>
                <Button
                  disabled={isApproved}
                  loading={gradeMut.isPending}
                  onClick={() => handleSave(true)}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {ar.grading.saveAndNext}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={safeIndex >= rows.length - 1}
                  onClick={() => setCurrentIndex((i) => Math.min(rows.length - 1, i + 1))}
                >
                  التالي
                  <ChevronLeft className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <p className="text-[11px] text-slate-400">
              اختصارات لوحة المفاتيح: Ctrl+Enter للحفظ والتالي · Alt+يمين/يسار للتنقل بين الإجابات
            </p>
          </Surface>

          {/* Answer Navigator */}
          <Surface className="space-y-2">
            <p className="text-xs font-semibold text-slate-600">قائمة الإجابات ({rows.length})</p>
            <div className="flex flex-wrap gap-2">
              {rows.map((r, idx) => {
                const isActive = idx === safeIndex;
                return (
                  <button
                    key={r.answer_id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-xs transition-colors cursor-pointer ${
                      isActive
                        ? 'border-g700 bg-g50 font-bold text-g800'
                        : r.score !== null
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>{r.answer_code}</span>
                    <span className="text-slate-400">·</span>
                    <span>س{r.question_position}</span>
                    {r.score !== null && <span className="text-emerald-700">({r.score})</span>}
                  </button>
                );
              })}
            </div>
          </Surface>
        </div>
      ) : null}
    </div>
  );
}
