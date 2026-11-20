import { create } from 'zustand';
import type {
  AttemptPaper,
  AttemptPaperQuestion,
  StudentApi,
} from '@thanaweya/student-core';
import { MonotonicExamTimer, AnswerQueue } from '@thanaweya/student-core';
import { appKeyValueStorage } from '../../platform/storage';

export type AnswerSaveState = 'saved' | 'saving' | 'failed';

interface ExamAttemptState {
  attemptId: string | null;
  paper: AttemptPaper | null;
  timer: MonotonicExamTimer | null;
  remainingSeconds: number;
  currentQuestionIndex: number;
  answers: Record<string, { option_id: string | null; text: string | null }>;
  saveStatuses: Record<string, AnswerSaveState>;
  reviewFlags: Record<string, boolean>;
  isSubmitting: boolean;
  isTimeUp: boolean;

  // Actions
  initAttempt: (attemptId: string, paper: AttemptPaper) => void;
  setCurrentQuestionIndex: (index: number) => void;
  toggleReviewFlag: (questionId: string) => void;
  updateMcqAnswer: (api: StudentApi, questionId: string, optionId: string | null) => Promise<void>;
  updateEssayAnswer: (api: StudentApi, questionId: string, text: string) => void;
  saveCurrentAnswer: (api: StudentApi, questionId: string) => Promise<void>;
  syncHeartbeat: (remainingSeconds: number) => void;
  tickTimer: () => void;
  setTimeUp: () => void;
  clearAttempt: () => void;
}

const answerQueue = new AnswerQueue(appKeyValueStorage);
const debounceTimers: Record<string, NodeJS.Timeout> = {};

export const useExamAttemptStore = create<ExamAttemptState>((set, get) => ({
  attemptId: null,
  paper: null,
  timer: null,
  remainingSeconds: 0,
  currentQuestionIndex: 0,
  answers: {},
  saveStatuses: {},
  reviewFlags: {},
  isSubmitting: false,
  isTimeUp: false,

  initAttempt: (attemptId, paper) => {
    const timer = new MonotonicExamTimer(paper.attempt.remaining_seconds);
    const answers: Record<string, { option_id: string | null; text: string | null }> = {};
    const saveStatuses: Record<string, AnswerSaveState> = {};

    for (const q of paper.questions) {
      answers[q.id] = {
        option_id: q.answer?.option_id ?? null,
        text: q.answer?.text ?? null,
      };
      saveStatuses[q.id] = 'saved';
    }

    set({
      attemptId,
      paper,
      timer,
      remainingSeconds: timer.getRemainingSeconds(),
      currentQuestionIndex: 0,
      answers,
      saveStatuses,
      reviewFlags: {},
      isSubmitting: false,
      isTimeUp: false,
    });
  },

  setCurrentQuestionIndex: (index) => {
    set({ currentQuestionIndex: index });
  },

  toggleReviewFlag: (questionId) => {
    const current = get().reviewFlags[questionId] ?? false;
    set((state) => ({
      reviewFlags: {
        ...state.reviewFlags,
        [questionId]: !current,
      },
    }));
  },

  updateMcqAnswer: async (api, questionId, optionId) => {
    const { attemptId } = get();
    if (!attemptId) return;

    // Instant local state update
    set((state) => ({
      answers: {
        ...state.answers,
        [questionId]: { option_id: optionId, text: null },
      },
      saveStatuses: {
        ...state.saveStatuses,
        [questionId]: 'saving',
      },
    }));

    try {
      await api.saveAnswer({
        attempt_id: attemptId,
        question_id: questionId,
        option_id: optionId,
        text: null,
      });

      set((state) => ({
        saveStatuses: { ...state.saveStatuses, [questionId]: 'saved' },
      }));
    } catch {
      // Save failed -> store in offline queue
      await answerQueue.enqueue({
        attemptId,
        questionId,
        optionId,
        text: null,
      });

      set((state) => ({
        saveStatuses: { ...state.saveStatuses, [questionId]: 'failed' },
      }));
    }
  },

  updateEssayAnswer: (api, questionId, text) => {
    const { attemptId } = get();
    if (!attemptId) return;

    // Cap at 20,000 characters per §11.4
    const cappedText = text.slice(0, 20000);

    set((state) => ({
      answers: {
        ...state.answers,
        [questionId]: { option_id: null, text: cappedText },
      },
      saveStatuses: {
        ...state.saveStatuses,
        [questionId]: 'saving',
      },
    }));

    // Debounce save by 800ms per §11.4
    if (debounceTimers[questionId]) {
      clearTimeout(debounceTimers[questionId]);
    }

    debounceTimers[questionId] = setTimeout(async () => {
      try {
        await api.saveAnswer({
          attempt_id: attemptId,
          question_id: questionId,
          option_id: null,
          text: cappedText,
        });

        set((state) => ({
          saveStatuses: { ...state.saveStatuses, [questionId]: 'saved' },
        }));
      } catch {
        await answerQueue.enqueue({
          attemptId,
          questionId,
          optionId: null,
          text: cappedText,
        });

        set((state) => ({
          saveStatuses: { ...state.saveStatuses, [questionId]: 'failed' },
        }));
      }
    }, 800);
  },

  saveCurrentAnswer: async (api, questionId) => {
    const { attemptId, answers } = get();
    if (!attemptId) return;
    const ans = answers[questionId];
    if (!ans) return;

    try {
      await api.saveAnswer({
        attempt_id: attemptId,
        question_id: questionId,
        option_id: ans.option_id,
        text: ans.text,
      });
      set((state) => ({
        saveStatuses: { ...state.saveStatuses, [questionId]: 'saved' },
      }));
    } catch {
      await answerQueue.enqueue({
        attemptId,
        questionId,
        optionId: ans.option_id,
        text: ans.text,
      });
      set((state) => ({
        saveStatuses: { ...state.saveStatuses, [questionId]: 'failed' },
      }));
    }
  },

  syncHeartbeat: (remainingSeconds) => {
    const { timer } = get();
    if (timer) {
      timer.resync(remainingSeconds);
      set({ remainingSeconds: timer.getRemainingSeconds() });
    }
  },

  tickTimer: () => {
    const { timer } = get();
    if (timer) {
      const remaining = timer.getRemainingSeconds();
      set({ remainingSeconds: remaining });
      if (remaining <= 0) {
        set({ isTimeUp: true });
      }
    }
  },

  setTimeUp: () => {
    set({ isTimeUp: true, remainingSeconds: 0 });
  },

  clearAttempt: () => {
    Object.values(debounceTimers).forEach(clearTimeout);
    set({
      attemptId: null,
      paper: null,
      timer: null,
      remainingSeconds: 0,
      currentQuestionIndex: 0,
      answers: {},
      saveStatuses: {},
      reviewFlags: {},
      isSubmitting: false,
      isTimeUp: false,
    });
  },
}));
