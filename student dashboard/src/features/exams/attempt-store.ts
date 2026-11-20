import { create } from 'zustand';

export type QuestionSaveState = 'idle' | 'saving' | 'saved' | 'failed';

interface ExamAttemptUiState {
  activeQuestionIndex: number;
  flaggedByAttempt: Record<string, Record<string, boolean>>;
  saveStateByQuestion: Record<string, QuestionSaveState>;
  setActiveQuestionIndex: (idx: number) => void;
  toggleFlag: (attemptId: string, questionId: string) => void;
  setQuestionSaveState: (questionId: string, state: QuestionSaveState) => void;
  resetAttemptUi: () => void;
}

const FLAGS_STORAGE_KEY = 'thanaweya_exam_flags';

function loadFlags(): Record<string, Record<string, boolean>> {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(FLAGS_STORAGE_KEY);
      if (raw) return JSON.parse(raw) as Record<string, Record<string, boolean>>;
    }
  } catch {
    // Ignore storage error
  }
  return {};
}

function saveFlags(flags: Record<string, Record<string, boolean>>): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(FLAGS_STORAGE_KEY, JSON.stringify(flags));
    }
  } catch {
    // Ignore storage error
  }
}

export const useExamAttemptStore = create<ExamAttemptUiState>((set) => ({
  activeQuestionIndex: 0,
  flaggedByAttempt: loadFlags(),
  saveStateByQuestion: {},
  setActiveQuestionIndex: (idx) => set({ activeQuestionIndex: idx }),
  toggleFlag: (attemptId, questionId) =>
    set((state) => {
      const currentForAttempt = state.flaggedByAttempt[attemptId] ?? {};
      const nextForAttempt = {
        ...currentForAttempt,
        [questionId]: !currentForAttempt[questionId],
      };
      const next = {
        ...state.flaggedByAttempt,
        [attemptId]: nextForAttempt,
      };
      saveFlags(next);
      return { flaggedByAttempt: next };
    }),
  setQuestionSaveState: (questionId, saveState) =>
    set((state) => ({
      saveStateByQuestion: {
        ...state.saveStateByQuestion,
        [questionId]: saveState,
      },
    })),
  resetAttemptUi: () => set({ activeQuestionIndex: 0, saveStateByQuestion: {} }),
}));
