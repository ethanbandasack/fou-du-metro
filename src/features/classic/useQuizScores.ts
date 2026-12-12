import { useEffect, useEffectEvent } from 'react';
import type { Player } from '@/features/auth/session';
import type { QuizState } from '@/features/classic/quizReducer';
import { addScore, finishedScore, parseStoredScores, SCORES_STORAGE_KEY, type QuizScore } from '@/features/classic/scores';
import type { QuizSettings } from '@/features/classic/settings';
import { useLocalStorageState } from '@/hooks/useLocalStorageState';

const EMPTY_SCORES: QuizScore[] = [];

export function useQuizScores(quiz: QuizState, settings: QuizSettings, player: Player | null, hardcore: boolean) {
  const [scores, setScores] = useLocalStorageState(SCORES_STORAGE_KEY, EMPTY_SCORES, parseStoredScores);

  // Only entering "finished" saves a result. A later login or score edit must not save it again.
  const save = useEffectEvent(() => {
    const score = finishedScore(quiz, settings, player, hardcore, new Date());
    if (score) setScores(previous => addScore(previous, score));
  });

  useEffect(() => {
    if (quiz.status === 'finished') save();
  }, [quiz.status]);

  return {
    scores,
    deleteScore: (id: string) => setScores(previous => previous.filter(score => score.id !== id)),
    clearScores: () => setScores([]),
  };
}
