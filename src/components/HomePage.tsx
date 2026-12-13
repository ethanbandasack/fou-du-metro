import { LayoutGrid, Blend } from 'lucide-react';
import type { Network } from '@/domain/network';
import { ActiveQuiz, QuizProvider, QuizTab } from '@/components/QuizTabs';

export default function HomePage({ network }: { network: Network }) {
  return (
    <QuizProvider>
      <div className="min-h-screen bg-background transition-colors duration-300">
        <nav className="bg-card sticky top-0 z-[70] transition-colors duration-300 shadow-sm w-full border-b border-border">
          <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-[var(--nav-height)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="hidden sm:inline text-3xl grayscale" aria-hidden>🚇</span>
              <span className="font-black text-lg sm:text-2xl tracking-tighter whitespace-nowrap">Fou du métro</span>
            </div>

            <div className="flex bg-muted rounded-lg p-1 shrink-0">
              <QuizTab quiz="classic"><LayoutGrid size={14} />Classique</QuizTab>
              <QuizTab quiz="intersection"><Blend size={14} />Intersection</QuizTab>
            </div>
          </div>
        </nav>

        <div className="max-w-[1400px] mx-auto">
          <main className="py-6 sm:py-12 px-4 sm:px-6">
            <ActiveQuiz network={network} />
          </main>

          <footer className="p-8 text-center bg-card transition-colors duration-300">
            <p className="text-[10px] font-bold text-gray-400 tracking-widest">© Pseudo, 2025-2026</p>
          </footer>
        </div>
      </div>
    </QuizProvider>
  );
}
