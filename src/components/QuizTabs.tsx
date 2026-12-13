'use client';

import { createContext, use, useState, type ReactNode } from 'react';
import { QuizGame } from '@/features/classic/QuizGame';
import { IntersectionQuiz } from '@/features/intersection/IntersectionQuiz';
import type { Network } from '@/domain/network';
import { openStations } from '@/domain/selection';
import { useToday } from '@/hooks/useToday';

type Quiz = 'classic' | 'intersection';
const QuizContext = createContext<[Quiz, (quiz: Quiz) => void] | null>(null);

export function QuizProvider({ children }: { children: ReactNode }) {
  const state = useState<Quiz>('classic');
  return <QuizContext value={state}>{children}</QuizContext>;
}

export function QuizTab({ quiz, children }: { quiz: Quiz; children: ReactNode }) {
  const [active, select] = use(QuizContext)!;
  return (
    <button
      type="button"
      onClick={() => select(quiz)}
      aria-pressed={active === quiz}
      className={`flex items-center gap-2 px-3 sm:px-6 py-2 text-[11px] font-bold transition-all rounded-md ${
        active === quiz ? 'bg-card text-foreground shadow-sm' : 'text-foreground/60 hover:text-foreground'
      }`}
    >
      {children}
    </button>
  );
}

export function ActiveQuiz({ network }: { network: Network }) {
  const [active] = use(QuizContext)!;
  const today = useToday();
  return active === 'classic' ? (
    <QuizGame lines={network.lines} />
  ) : (
    <IntersectionQuiz allStations={openStations(network.stations, network.lines, today)} />
  );
}
