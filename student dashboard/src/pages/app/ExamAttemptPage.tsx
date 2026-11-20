import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flag,
  LayoutGrid,
  RefreshCw,
  WifiOff,
  X,
} from 'lucide-react';
import { Button, Card, ErrorBanner, PageLoader } from '../../components/ui/Primitives';
import { useStudentApi } from '../../data/api-provider';
import type { AttemptPaper, AttemptPaperQuestion } from '../../data/client';
import { triggerSessionReplacedIfApplicable } from '../../features/auth/use-session';
import { useExamAttemptStore } from '../../features/exams/attempt-store';
import { AR } from '../../i18n/ar';
import { answerQueue } from '../../lib/answer-queue';
import { normalizeError } from '../../lib/errors';
import { formatCountdown } from '../../lib/format';
import { sanitizeRichHtml } from '../../lib/sanitize';
import { ServerClock } from '../../lib/server-clock';

type TerminalState = null | 'submitted' | 'auto_submitted' | 'time_up';

export function ExamAttemptPage() {
  const { examId = '' } = useParams();
  const navigate = useNavigate();
  const api = useStudentApi();

  const {
    activeQuestionIndex,
    flaggedByAttempt,
    saveStateByQuestion,
    setActiveQuestionIndex,
    toggleFlag,
    setQuestionSaveState,
    resetAttemptUi,
  } = useExamAttemptStore();

  const [paper, setPaper] = useState<AttemptPaper | null>(null);
  const [bootError, setBootError] = useState<unknown>(null);
  const [booting, setBooting] = useState(true);
  const [answers, setAnswers] = useState<
    Record<string, { option_id: string | null; text: string | null }>
  >({});
  const [remainingMs, setRemainingMs] = useState<number>(0);
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [syncingQueue, setSyncingQueue] = useState(false);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [terminalState, setTerminalState] = useState<TerminalState>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [zoomImg, setZoomImg] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const clockRef = useRef(new ServerClock());
  const essayDebounceRef = useRef<Record<string, number>>({});
  const lastAnnouncedSecondRef = useRef<number>(-1);
  const autoSubmitTriggeredRef = useRef(false);
  const answersRef = useRef(answers);
  answersRef.current = answers;

  const attemptId = paper?.attempt.id ?? '';
  const questions = paper?.questions ?? [];
  const safeIndex = Math.min(activeQuestionIndex, Math.max(0, questions.length - 1));
  const currentQuestion: AttemptPaperQuestion | null = questions[safeIndex] ?? null;

  // Boot: startAttempt -> getAttemptPaper
  const boot = useCallback(async () => {
    setBooting(true);
    setBootError(null);
    resetAttemptUi();
    try {
      const attId = await api.startAttempt(examId);
      const loaded = await api.getAttemptPaper(attId);
      clockRef.current.sync(loaded.attempt.server_now);
      setPaper(loaded);

      const initialAnswers: Record<string, { option_id: string | null; text: string | null }> = {};
      for (const q of loaded.questions) {
        initialAnswers[q.id] = {
          option_id: q.answer.option_id,
          text: q.answer.text,
        };
      }
      // Reapply any unsent queued answers locally
      const queued = answerQueue.list(loaded.attempt.id);
      for (const item of queued) {
        initialAnswers[item.questionId] = {
          option_id: item.optionId,
          text: item.text,
        };
      }
      setAnswers(initialAnswers);
      setRemainingMs(clockRef.current.getRemainingMs(loaded.attempt.deadline_at));
    } catch (err) {
      if (triggerSessionReplacedIfApplicable(err)) return;
      const norm = normalizeError(err);
      if (norm.code === 'ALREADY_SUBMITTED' || norm.code === 'ATTEMPT_CLOSED') {
        setTerminalState('submitted');
      } else if (norm.code === 'TIME_UP') {
        setTerminalState('time_up');
      } else {
        setBootError(norm);
      }
    } finally {
      setBooting(false);
    }
  }, [api, examId, resetAttemptUi]);

  useEffect(() => {
    void boot();
  }, [boot]);

  const flushOfflineQueue = useCallback(
    async (attId: string) => {
      const pending = answerQueue.list(attId);
      if (pending.length === 0) return;
      setSyncingQueue(true);
      try {
        const res = await api.saveAnswer;
        void res;
        const result = await answerQueue.flush(attId, async (entry) => {
          await api.saveAnswer({
            attempt_id: entry.attemptId,
            question_id: entry.questionId,
            option_id: entry.optionId,
            text: entry.text,
          });
          setQuestionSaveState(entry.questionId, 'saved');
        });
        if (result.failed) {
          if (triggerSessionReplacedIfApplicable(result.error)) return;
          const norm = normalizeError(result.error);
          if (norm.code === 'TIME_UP' || norm.code === 'ATTEMPT_CLOSED') {
            answerQueue.clearAttempt(attId);
            setTerminalState('auto_submitted');
          }
        }
      } finally {
        setSyncingQueue(false);
      }
    },
    [api, setQuestionSaveState]
  );

  const persistAnswer = useCallback(
    async (questionId: string, optionId: string | null, text: string | null) => {
      if (!attemptId || terminalState) return;
      setQuestionSaveState(questionId, 'saving');

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setIsOffline(true);
        answerQueue.enqueue({ attemptId, questionId, optionId, text });
        setQuestionSaveState(questionId, 'failed');
        return;
      }

      try {
        await api.saveAnswer({
          attempt_id: attemptId,
          question_id: questionId,
          option_id: optionId,
          text,
        });
        answerQueue.remove(attemptId, questionId);
        setQuestionSaveState(questionId, 'saved');
      } catch (err) {
        if (triggerSessionReplacedIfApplicable(err)) return;
        const norm = normalizeError(err);
        if (norm.code === 'TIME_UP' || norm.code === 'ATTEMPT_CLOSED') {
          setTerminalState('auto_submitted');
          return;
        }
        answerQueue.enqueue({ attemptId, questionId, optionId, text });
        setQuestionSaveState(questionId, 'failed');
      }
    },
    [api, attemptId, setQuestionSaveState, terminalState]
  );

  // Flush any pending essay debounces & queue then submit
  const handleFinalSubmit = useCallback(
    async (isTimeout = false) => {
      if (!attemptId || submitting || terminalState) return;
      setSubmitting(true);
      try {
        // Clear pending essay timers and enqueue their current text
        for (const [qId, timerId] of Object.entries(essayDebounceRef.current)) {
          window.clearTimeout(timerId);
          delete essayDebounceRef.current[qId];
          const val = answersRef.current[qId];
          if (val) {
            answerQueue.enqueue({
              attemptId,
              questionId: qId,
              optionId: val.option_id,
              text: val.text,
            });
          }
        }
        await flushOfflineQueue(attemptId);
        const status = await api.submitAttempt(attemptId);
        answerQueue.clearAttempt(attemptId);
        setSubmitModalOpen(false);
        setTerminalState(isTimeout ? 'time_up' : status);
      } catch (err) {
        if (triggerSessionReplacedIfApplicable(err)) return;
        const norm = normalizeError(err);
        if (norm.code === 'TIME_UP' || norm.code === 'ATTEMPT_CLOSED') {
          setTerminalState('time_up');
        } else {
          setBootError(norm);
        }
      } finally {
        setSubmitting(false);
      }
    },
    [api, attemptId, flushOfflineQueue, submitting, terminalState]
  );

  // Countdown tick + accessibility announcements + auto-submit at 0
  useEffect(() => {
    if (!paper || terminalState) return;
    const deadline = paper.attempt.deadline_at;

    const tickTimer = window.setInterval(() => {
      const rem = clockRef.current.getRemainingMs(deadline);
      setRemainingMs(rem);
      const sec = Math.ceil(rem / 1000);

      if (sec > 60 && sec % 60 === 0 && lastAnnouncedSecondRef.current !== sec) {
        lastAnnouncedSecondRef.current = sec;
        setLiveAnnouncement(`متبقٍ ${Math.floor(sec / 60)} دقيقة على انتهاء الامتحان`);
      } else if (sec <= 60 && sec > 0 && sec % 10 === 0 && lastAnnouncedSecondRef.current !== sec) {
        lastAnnouncedSecondRef.current = sec;
        setLiveAnnouncement(`متبقٍ ${sec} ثانية على انتهاء الامتحان`);
      }

      if (rem <= 0 && !autoSubmitTriggeredRef.current) {
        autoSubmitTriggeredRef.current = true;
        void handleFinalSubmit(true);
      }
    }, 1000);

    return () => window.clearInterval(tickTimer);
  }, [paper, terminalState, handleFinalSubmit]);

  // Heartbeat every 30s and on focus
  useEffect(() => {
    if (!attemptId || terminalState) return;

    const runHeartbeat = async () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      try {
        await flushOfflineQueue(attemptId);
        const hb = await api.attemptHeartbeat(attemptId);
        clockRef.current.sync(hb.server_now);
        if (hb.status !== 'in_progress') {
          setTerminalState('auto_submitted');
        } else if (paper) {
          setRemainingMs(clockRef.current.getRemainingMs(paper.attempt.deadline_at));
        }
      } catch (err) {
        if (triggerSessionReplacedIfApplicable(err)) return;
        const norm = normalizeError(err);
        if (norm.code === 'TIME_UP' || norm.code === 'ATTEMPT_CLOSED') {
          setTerminalState('auto_submitted');
        }
      }
    };

    const interval = window.setInterval(() => {
      void runHeartbeat();
    }, 30_000);

    const onFocus = () => {
      void runHeartbeat();
    };
    window.addEventListener('focus', onFocus);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [api, attemptId, flushOfflineQueue, paper, terminalState]);

  // Offline / Online listeners + automatic queue flush on reconnect
  useEffect(() => {
    const handleOffline = () => setIsOffline(true);
    const handleOnline = () => {
      setIsOffline(false);
      if (attemptId && !terminalState) {
        void flushOfflineQueue(attemptId);
      }
    };
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [attemptId, flushOfflineQueue, terminalState]);

  // beforeunload & back-button guard while attempt is active
  useEffect(() => {
    if (!paper || terminalState) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    const onPopState = () => {
      const leave = window.confirm('الامتحان لا يزال جاريًا. هل أنت متأكد من مغادرة الصفحة؟');
      if (!leave) {
        window.history.pushState(null, '', window.location.href);
      }
    };
    window.history.pushState(null, '', window.location.href);
    window.addEventListener('beforeunload', onBeforeUnload);
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.removeEventListener('popstate', onPopState);
    };
  }, [paper, terminalState]);

  const sanitizedPromptHtml = useMemo(() => {
    if (!currentQuestion) return '';
    return sanitizeRichHtml(currentQuestion.prompt_html);
  }, [currentQuestion]);

  if (booting) return <PageLoader />;

  if (terminalState) {
    return (
      <div className="mx-auto max-w-lg py-12">
        <Card className="text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-[#187750]" />
          <h1 className="mt-4 text-2xl font-bold text-slate-900">
            {terminalState === 'time_up'
              ? AR.attempt.timeUpTitle
              : terminalState === 'auto_submitted'
                ? AR.attempt.autoSubmittedTitle
                : AR.attempt.submittedSuccessTitle}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {AR.attempt.submittedSuccessBody}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to="/app/exams"
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#187750] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#125C3E]"
            >
              {AR.exams.backToList}
            </Link>
            <Button variant="outline" onClick={() => navigate('/app/results')}>
              {AR.nav.results}
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (bootError || !paper || !currentQuestion) {
    return (
      <div className="mx-auto max-w-xl py-10 space-y-4">
        <ErrorBanner error={bootError ?? new Error('تعذر تحميل ورقة الامتحان')} onRetry={() => void boot()} />
        <Link to="/app/exams" className="inline-block text-sm font-semibold text-[#187750] hover:underline">
          {AR.exams.backToList}
        </Link>
      </div>
    );
  }

  const flags = flaggedByAttempt[attemptId] ?? {};
  const isAnswered = (q: AttemptPaperQuestion) => {
    const ans = answers[q.id];
    if (!ans) return false;
    return q.type === 'mcq' ? Boolean(ans.option_id) : Boolean(ans.text && ans.text.trim().length > 0);
  };
  const unansweredCount = questions.filter((q) => !isAnswered(q)).length;
  const flaggedCount = questions.filter((q) => Boolean(flags[q.id])).length;

  const isUnder5Min = remainingMs > 0 && remainingMs <= 5 * 60_000;
  const isUnder1Min = remainingMs > 0 && remainingMs <= 60_000;

  const handleSelectMcq = (questionId: string, optionId: string | null) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: { option_id: optionId, text: null },
    }));
    void persistAnswer(questionId, optionId, null);
  };

  const handleEssayChange = (questionId: string, rawText: string) => {
    const capped = rawText.slice(0, 20_000);
    setAnswers((prev) => ({
      ...prev,
      [questionId]: { option_id: null, text: capped },
    }));
    if (essayDebounceRef.current[questionId]) {
      window.clearTimeout(essayDebounceRef.current[questionId]);
    }
    essayDebounceRef.current[questionId] = window.setTimeout(() => {
      delete essayDebounceRef.current[questionId];
      void persistAnswer(questionId, null, capped);
    }, 800);
  };

  const handleEssayBlur = (questionId: string) => {
    if (essayDebounceRef.current[questionId]) {
      window.clearTimeout(essayDebounceRef.current[questionId]);
      delete essayDebounceRef.current[questionId];
    }
    const text = answersRef.current[questionId]?.text ?? '';
    void persistAnswer(questionId, null, text);
  };

  const currentAnswer = answers[currentQuestion.id] ?? { option_id: null, text: null };
  const currentSaveState = saveStateByQuestion[currentQuestion.id] ?? 'idle';
  const isCurrentFlagged = Boolean(flags[currentQuestion.id]);

  const navigatorGrid = (
    <div className="grid grid-cols-5 gap-2">
      {questions.map((q, idx) => {
        const answered = isAnswered(q);
        const flagged = Boolean(flags[q.id]);
        const active = idx === safeIndex;
        return (
          <button
            key={q.id}
            type="button"
            onClick={() => {
              setActiveQuestionIndex(idx);
              setMobileNavOpen(false);
            }}
            aria-label={`سؤال ${idx + 1}${answered ? ' مجاب' : ' غير مجاب'}${flagged ? ' مميز للمراجعة' : ''}`}
            className={`relative flex h-11 items-center justify-center rounded-xl border text-sm font-bold tabular-nums transition-colors ${
              active
                ? 'border-[#187750] bg-[#187750] text-white'
                : answered
                  ? 'border-[#187750]/40 bg-[#E8F5EF] text-[#125C3E]'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <span>{idx + 1}</span>
            {flagged ? (
              <Flag className="absolute -left-1 -top-1 h-3.5 w-3.5 fill-amber-500 text-amber-600" />
            ) : null}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="sr-only" aria-live="polite">
        {liveAnnouncement}
      </div>

      {/* Distraction-free Top Attempt Bar */}
      <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3">
        <div className="flex items-center gap-3">
          <div
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-base font-bold tabular-nums ${
              isUnder1Min
                ? 'bg-red-100 text-red-800'
                : isUnder5Min
                  ? 'bg-amber-100 text-amber-900'
                  : 'bg-[#F3FAF6] text-[#125C3E]'
            }`}
          >
            <Clock className="h-4 w-4 shrink-0" />
            <span dir="ltr">{formatCountdown(remainingMs)}</span>
          </div>

          <span className="text-xs font-medium text-slate-600 tabular-nums">
            سؤال {safeIndex + 1} من {questions.length}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-800 lg:hidden"
          >
            <LayoutGrid className="h-4 w-4" />
            <span>الأسئلة</span>
          </button>

          <Button onClick={() => setSubmitModalOpen(true)}>{AR.attempt.submitExamBtn}</Button>
        </div>
      </div>

      {isUnder1Min ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-900"
        >
          {AR.attempt.warning1Min}
        </div>
      ) : isUnder5Min ? (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-900"
        >
          {AR.attempt.warning5Min}
        </div>
      ) : null}

      {isOffline ? (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-950"
        >
          <WifiOff className="h-5 w-5 shrink-0 text-amber-700" />
          <span>{AR.attempt.offlineBanner}</span>
        </div>
      ) : null}

      {syncingQueue ? (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-700">
          {AR.attempt.syncingQueue}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Question Card */}
        <div className="space-y-4 lg:col-span-8">
          <Card className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 tabular-nums">
                <span>السؤال {currentQuestion.position}</span>
                <span aria-hidden="true">·</span>
                <span>{currentQuestion.points} درجات</span>
              </div>

              <div className="flex items-center gap-3">
                {/* Save status indicator */}
                {currentSaveState === 'saving' ? (
                  <span className="text-xs text-slate-500">{AR.attempt.saving}</span>
                ) : currentSaveState === 'saved' ? (
                  <span className="text-xs font-medium text-[#187750]">{AR.attempt.saved}</span>
                ) : currentSaveState === 'failed' ? (
                  <button
                    type="button"
                    onClick={() =>
                      void persistAnswer(
                        currentQuestion.id,
                        currentAnswer.option_id,
                        currentAnswer.text
                      )
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:underline"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>
                      {AR.attempt.saveFailed} — {AR.attempt.retrySave}
                    </span>
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={() => toggleFlag(attemptId, currentQuestion.id)}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold ${
                    isCurrentFlagged
                      ? 'border-amber-300 bg-amber-50 text-amber-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Flag className="h-3.5 w-3.5" />
                  <span>
                    {isCurrentFlagged ? AR.attempt.unflagReview : AR.attempt.flagForReview}
                  </span>
                </button>
              </div>
            </div>

            {/* Prompt HTML */}
            <div
              className="prose-arabic"
              onClick={(e) => {
                const target = e.target as HTMLElement;
                if (target.tagName === 'IMG') {
                  const src = (target as HTMLImageElement).getAttribute('src');
                  if (src) setZoomImg(src);
                }
              }}
              dangerouslySetInnerHTML={{ __html: sanitizedPromptHtml }}
            />

            {/* Answer Input */}
            {currentQuestion.type === 'mcq' ? (
              <div className="space-y-2.5" role="radiogroup" aria-label={`خيارات السؤال ${currentQuestion.position}`}>
                {currentQuestion.options.map((opt, optIdx) => {
                  const selected = currentAnswer.option_id === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => handleSelectMcq(currentQuestion.id, opt.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
                          e.preventDefault();
                          const nextOpt =
                            currentQuestion.options[(optIdx + 1) % currentQuestion.options.length];
                          handleSelectMcq(currentQuestion.id, nextOpt.id);
                        } else if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
                          e.preventDefault();
                          const prevOpt =
                            currentQuestion.options[
                              (optIdx - 1 + currentQuestion.options.length) %
                                currentQuestion.options.length
                            ];
                          handleSelectMcq(currentQuestion.id, prevOpt.id);
                        }
                      }}
                      className={`flex min-h-[52px] w-full items-center gap-3 rounded-xl border px-4 py-3 text-start text-sm font-medium transition-colors ${
                        selected
                          ? 'border-[#187750] bg-[#E8F5EF] text-[#11593C]'
                          : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                          selected ? 'border-[#187750] bg-[#187750]' : 'border-slate-400'
                        }`}
                      >
                        {selected ? <span className="h-2 w-2 rounded-full bg-white" /> : null}
                      </span>
                      <span
                        className="flex-1"
                        dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(opt.text_html) }}
                      />
                    </button>
                  );
                })}

                {currentAnswer.option_id ? (
                  <button
                    type="button"
                    onClick={() => handleSelectMcq(currentQuestion.id, null)}
                    className="mt-1 min-h-[40px] text-xs font-semibold text-slate-600 hover:text-red-700"
                  >
                    {AR.attempt.clearChoice}
                  </button>
                ) : null}
              </div>
            ) : (
              <div>
                <textarea
                  rows={8}
                  maxLength={20_000}
                  value={currentAnswer.text ?? ''}
                  onChange={(e) => handleEssayChange(currentQuestion.id, e.target.value)}
                  onBlur={() => handleEssayBlur(currentQuestion.id)}
                  placeholder={AR.attempt.essayPlaceholder}
                  aria-label="الإجابة المقالية"
                  className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-sm leading-relaxed text-slate-900"
                />
                <p className="mt-1.5 text-left text-xs text-slate-500 tabular-nums">
                  {AR.attempt.charCount((currentAnswer.text ?? '').length, 20_000)}
                </p>
              </div>
            )}

            {/* Question Prev / Next */}
            <div className="flex items-center justify-between border-t border-slate-100 pt-4">
              <Button
                variant="outline"
                disabled={safeIndex === 0}
                onClick={() => setActiveQuestionIndex(Math.max(0, safeIndex - 1))}
              >
                <ArrowRight className="h-4 w-4" />
                <span>{AR.attempt.prevQuestion}</span>
              </Button>
              <Button
                variant="outline"
                disabled={safeIndex >= questions.length - 1}
                onClick={() =>
                  setActiveQuestionIndex(Math.min(questions.length - 1, safeIndex + 1))
                }
              >
                <span>{AR.attempt.nextQuestion}</span>
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </div>
          </Card>
        </div>

        {/* Desktop Navigator Sidebar */}
        <aside className="hidden lg:col-span-4 lg:block">
          <Card className="sticky top-24 space-y-4">
            <h2 className="text-base font-bold text-slate-900">{AR.attempt.questionNavigator}</h2>
            {navigatorGrid}
            <div className="space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600 tabular-nums">
              <p>الأسئلة غير المجابة: {unansweredCount}</p>
              <p>المميزة للمراجعة: {flaggedCount}</p>
            </div>
          </Card>
        </aside>
      </div>

      {/* Mobile Navigator Bottom Sheet */}
      {mobileNavOpen ? (
        <div className="fixed inset-0 z-50 flex items-end bg-slate-900/50 lg:hidden">
          <div className="w-full rounded-t-2xl bg-white p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">{AR.attempt.questionNavigator}</h2>
              <button
                type="button"
                aria-label={AR.common.close}
                onClick={() => setMobileNavOpen(false)}
                className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {navigatorGrid}
          </div>
        </div>
      ) : null}

      {/* Manual Submit Confirmation Dialog */}
      {submitModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-submit-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
        >
          <Card className="w-full max-w-md space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-amber-600" />
              <div>
                <h2 id="confirm-submit-title" className="text-lg font-bold text-slate-900">
                  {AR.attempt.confirmSubmitTitle}
                </h2>
                <p className="mt-1 text-sm text-slate-600">{AR.attempt.confirmSubmitNote}</p>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 p-3.5 text-sm text-slate-800 tabular-nums space-y-1">
              <p>إجمالي الأسئلة: {questions.length}</p>
              <p>أسئلة بدون إجابة: {unansweredCount}</p>
              <p>أسئلة مميزة للمراجعة: {flaggedCount}</p>
            </div>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="outline" onClick={() => setSubmitModalOpen(false)}>
                {AR.attempt.cancelAction}
              </Button>
              <Button loading={submitting} onClick={() => void handleFinalSubmit(false)}>
                {AR.attempt.confirmSubmitAction}
              </Button>
            </div>
          </Card>
        </div>
      ) : null}

      {/* Image Zoom Lightbox */}
      {zoomImg ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-4"
          onClick={() => setZoomImg(null)}
        >
          <img
            src={zoomImg}
            alt="صورة السؤال مكبرة"
            referrerPolicy="no-referrer"
            className="max-h-[90vh] max-w-full rounded-xl bg-white"
          />
        </div>
      ) : null}
    </div>
  );
}
