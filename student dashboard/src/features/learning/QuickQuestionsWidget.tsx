import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import {
  Button,
  Card,
  ErrorBanner,
  PageLoader,
  PaywallPanel,
} from '../../components/ui/Primitives';
import { useStudentApi } from '../../data/api-provider';
import type { AnswerQuickQuestionResult } from '../../data/client';
import { queryKeys } from '../../data/query-keys';
import { AR } from '../../i18n/ar';
import { normalizeError } from '../../lib/errors';

export function QuickQuestionsWidget({
  itemId,
  termId,
  onAllAnswered,
}: {
  itemId: string;
  termId: string;
  onAllAnswered: () => void;
}) {
  const api = useStudentApi();
  const queryClient = useQueryClient();
  const [currentIdx, setCurrentIdx] = useState(0);
  const [resultsByQ, setResultsByQ] = useState<
    Record<string, { selectedOptionId: string; result: AnswerQuickQuestionResult; attempts: number }>
  >({});
  const [retryModeByQ, setRetryModeByQ] = useState<Record<string, boolean>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<unknown>(null);

  const qqQuery = useQuery({
    queryKey: queryKeys.quickQuestions(itemId),
    queryFn: () => api.getQuickQuestions(itemId),
  });

  // Restore saved answers on reload
  useEffect(() => {
    if (!qqQuery.data) return;
    const prev = qqQuery.data.previousAnswers;
    setResultsByQ((curr) => {
      const next = { ...curr };
      for (const [qId, rec] of Object.entries(prev)) {
        if (!next[qId]) {
          next[qId] = {
            selectedOptionId: rec.selected_option_id,
            result: {
              is_correct: rec.is_correct,
              correct_option_id: rec.is_correct ? rec.selected_option_id : '',
              explanation: null,
            },
            attempts: rec.attempts_count,
          };
        }
      }
      return next;
    });
  }, [qqQuery.data]);

  if (qqQuery.isLoading) return <PageLoader />;
  if (qqQuery.isError) {
    const err = normalizeError(qqQuery.error);
    if (err.code === 'NOT_ALLOWED') {
      return <PaywallPanel termId={termId} priceEgp={null} />;
    }
    return <ErrorBanner error={err} onRetry={() => void qqQuery.refetch()} />;
  }

  const questions = qqQuery.data?.questions ?? [];
  const optionsByQuestion = qqQuery.data?.optionsByQuestion ?? {};
  const previousAnswers = qqQuery.data?.previousAnswers ?? {};

  if (questions.length === 0) {
    return <Card>لا توجد أسئلة سريعة في هذا الجزء.</Card>;
  }

  const safeIdx = Math.min(currentIdx, questions.length - 1);
  const currentQuestion = questions[safeIdx];
  const options = optionsByQuestion[currentQuestion.id] ?? [];
  const activeResult = resultsByQ[currentQuestion.id];
  const isRetrying = Boolean(retryModeByQ[currentQuestion.id]);
  const showFeedback = Boolean(activeResult && !isRetrying);

  const allAnsweredCount = questions.filter((q) => Boolean(resultsByQ[q.id])).length;
  const firstAttemptCorrectCount = questions.filter((q) => {
    const prev = previousAnswers[q.id];
    if (prev) return prev.first_attempt_correct;
    return resultsByQ[q.id]?.result.is_correct ?? false;
  }).length;

  const handleSelectOption = async (optionId: string) => {
    setActionError(null);
    setSubmittingId(optionId);
    try {
      const res = await api.answerQuickQuestion(currentQuestion.id, optionId);
      setResultsByQ((curr) => ({
        ...curr,
        [currentQuestion.id]: {
          selectedOptionId: optionId,
          result: res,
          attempts: (curr[currentQuestion.id]?.attempts ?? 0) + 1,
        },
      }));
      setRetryModeByQ((curr) => ({ ...curr, [currentQuestion.id]: false }));
      await queryClient.invalidateQueries({ queryKey: queryKeys.quickQuestions(itemId) });

      const newlyAnsweredCount = questions.filter(
        (q) => q.id === currentQuestion.id || Boolean(resultsByQ[q.id])
      ).length;
      if (newlyAnsweredCount === questions.length) {
        onAllAnswered();
      }
    } catch (err) {
      setActionError(normalizeError(err));
    } finally {
      setSubmittingId(null);
    }
  };

  if (actionError && normalizeError(actionError).code === 'NOT_ALLOWED') {
    return <PaywallPanel termId={termId} priceEgp={null} />;
  }

  return (
    <Card className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h3 className="text-lg font-bold text-slate-900">{AR.lesson.quickQuestionsTitle}</h3>
          <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
            {AR.lesson.questionOf(safeIdx + 1, questions.length)}
          </p>
        </div>

        {/* Progress Dots */}
        <div className="flex items-center gap-2" aria-label="تقدم الأسئلة">
          {questions.map((q, idx) => {
            const answered = resultsByQ[q.id];
            const isCurrent = idx === safeIdx;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => setCurrentIdx(idx)}
                aria-label={`الانتقال للسؤال ${idx + 1}`}
                className={`h-3 w-3 rounded-full transition-transform ${
                  isCurrent ? 'scale-125 ring-2 ring-[#187750]/40' : ''
                } ${
                  answered
                    ? answered.result.is_correct
                      ? 'bg-[#187750]'
                      : 'bg-amber-500'
                    : 'bg-slate-300'
                }`}
              />
            );
          })}
        </div>
      </div>

      {actionError ? <ErrorBanner error={actionError} /> : null}

      <p className="text-base font-semibold leading-relaxed text-slate-900">
        {currentQuestion.prompt}
      </p>

      <div className="space-y-2.5">
        {options.map((opt) => {
          const isSelected = activeResult?.selectedOptionId === opt.id;
          const isCorrectOption =
            showFeedback &&
            (activeResult?.result.correct_option_id === opt.id ||
              (activeResult?.result.is_correct && isSelected));
          const isWrongSelected =
            showFeedback && isSelected && !activeResult?.result.is_correct;

          return (
            <button
              key={opt.id}
              type="button"
              disabled={Boolean(submittingId) || showFeedback}
              onClick={() => void handleSelectOption(opt.id)}
              className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-start text-sm font-medium transition-colors ${
                isCorrectOption
                  ? 'border-[#187750] bg-[#E8F5EF] text-[#11593C]'
                  : isWrongSelected
                    ? 'border-red-300 bg-red-50 text-red-900'
                    : 'border-slate-200 bg-white text-slate-800 hover:border-[#187750]/50 hover:bg-slate-50'
              }`}
            >
              <span>{opt.text}</span>
              {isCorrectOption ? <CheckCircle2 className="h-5 w-5 shrink-0 text-[#187750]" /> : null}
              {isWrongSelected ? <XCircle className="h-5 w-5 shrink-0 text-red-600" /> : null}
            </button>
          );
        })}
      </div>

      {showFeedback && activeResult ? (
        <div
          className={`rounded-xl border p-4 text-sm ${
            activeResult.result.is_correct
              ? 'border-[#187750]/30 bg-[#F3FAF6] text-[#125C3E]'
              : 'border-amber-200 bg-amber-50 text-amber-950'
          }`}
        >
          <p className="font-bold">
            {activeResult.result.is_correct ? AR.lesson.correctAnswer : AR.lesson.wrongAnswer}
          </p>
          {activeResult.result.explanation ? (
            <p className="mt-1.5 leading-relaxed text-slate-800">
              {activeResult.result.explanation}
            </p>
          ) : null}
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Button
              variant="outline"
              onClick={() =>
                setRetryModeByQ((curr) => ({ ...curr, [currentQuestion.id]: true }))
              }
            >
              <RotateCcw className="h-4 w-4" />
              <span>{AR.lesson.retryQuestion}</span>
            </Button>
            <span className="text-xs text-slate-600 tabular-nums">
              عدد المحاولات: {activeResult.attempts}
            </span>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={safeIdx === 0}
            onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
          >
            السؤال السابق
          </Button>
          <Button
            variant="outline"
            disabled={safeIdx >= questions.length - 1}
            onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
          >
            السؤال التالي
          </Button>
        </div>

        {allAnsweredCount === questions.length ? (
          <p className="text-sm font-semibold text-[#187750] tabular-nums">
            {AR.lesson.firstAttemptSummary(firstAttemptCorrectCount, questions.length)}
          </p>
        ) : null}
      </div>
    </Card>
  );
}
