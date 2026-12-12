import { useEffect, useMemo, useReducer, useState } from 'react';
import { createMatcher } from '@/domain/matching';
import type { Line } from '@/domain/network';
import { classicSelection, openLineIds } from '@/domain/selection';
import { initialQuizState, quizReducer } from '@/features/classic/quizReducer';
import type { QuizSettings } from '@/features/classic/settings';
import { useVoice } from '@/features/voice/useVoice';
import { useToday } from '@/hooks/useToday';

export function useClassicQuiz(lines: Line[], settings: QuizSettings, hardcore: boolean) {
  const today = useToday();
  const { selectedLines, selectedModes, includeFuture } = settings;
  const { lines: playLines, answers, namesOf } = useMemo(
    () => classicSelection(lines, { selectedLines, selectedModes, includeFuture, today }),
    [lines, selectedLines, selectedModes, includeFuture, today]
  );
  const openLines = useMemo(() => openLineIds(lines, today), [lines, today]);
  const matcher = useMemo(() => createMatcher(answers, hardcore), [answers, hardcore]);
  const [quiz, dispatch] = useReducer(quizReducer, answers.length, initialQuizState);

  // Reset only the round. The table keeps manual choices and the map keeps its zoom on difficulty changes.
  const [rules, setRules] = useState({ answers, hardcore });
  if (rules.answers !== answers || rules.hardcore !== hardcore) {
    setRules({ answers, hardcore });
    dispatch({ type: 'reset', total: answers.length });
  }

  useEffect(() => {
    if (quiz.status !== 'running') return;
    const id = setInterval(() => dispatch({ type: 'tick' }), 1000);
    return () => clearInterval(id);
  }, [quiz.status]);

  const onInput = (value: string) => dispatch({ type: 'input', value, keys: matcher.typed(value) });
  const voice = useVoice(quiz.status === 'running', transcript => {
    if (quiz.status === 'running') dispatch({ type: 'guess', keys: matcher.spoken(transcript) });
  });

  return { quiz, dispatch, playLines, openLines, lastFoundNames: namesOf(quiz.lastFound), voice, onInput };
}
