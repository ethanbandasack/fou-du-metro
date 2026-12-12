'use client';

import { useEffect, useMemo, useReducer, useRef, useState, type SubmitEvent } from 'react';
import { createMatcher } from '@/domain/matching';
import type { Station } from '@/domain/network';
import {
  buildCategories,
  questionTargets,
  randomPick,
  selectedCategory,
  type Category,
} from '@/features/intersection/categories';
import { IntersectionSettings } from '@/features/intersection/IntersectionSettings';
import { StationGrid } from '@/features/intersection/StationGrid';
import { indexMetroStations } from '@/features/intersection/stationIndex';
import { useHardcore } from '@/hooks/useHardcore';
import { useVoice } from '@/features/voice/useVoice';
import { VoiceButton, VoiceStatus } from '@/features/voice/VoiceControls';
import { initialIntersectionState, intersectionReducer } from '@/features/intersection/intersectionReducer';

export function IntersectionQuiz({ allStations }: { allStations: Station[] }) {
  const { stations, answers, byName, suggest } = useMemo(() => indexMetroStations(allStations), [allStations]);
  const categories = useMemo(() => buildCategories(stations), [stations]);
  const [hardcore, setHardcore] = useHardcore();
  const matcher = useMemo(() => createMatcher(answers, hardcore), [answers, hardcore]);

  // This quiz mounts after the player selects it, so random picks only run on the client.
  const [game, dispatch] = useReducer(intersectionReducer, categories, choices =>
    initialIntersectionState([randomPick(choices, 'line'), randomPick(choices, 'geo')])
  );
  const { picks, twoCategories, input, found, revealed, errorShake } = game;
  const [suggestionsEnabled, setSuggestionsEnabled] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);

  const targets = useMemo(
    () => questionTargets(stations, categories, twoCategories ? picks : [picks[0]]),
    [stations, categories, twoCategories, picks]
  );
  const isEmpty = targets.length === 0;
  const [catA, catB] = picks.map(pick => selectedCategory(categories, pick));

  const suggestions = useMemo(
    // Suggestions would hand out the exact names: none in hardcore.
    () => (suggestionsEnabled && !hardcore ? suggest(input) : []),
    [suggest, input, suggestionsEnabled, hardcore]
  );

  useEffect(() => {
    if (!errorShake) return;
    const id = setTimeout(() => dispatch({ type: 'clearError' }), 500);
    return () => clearTimeout(id);
  }, [errorShake]);

  const guess = (text: string) => {
    dispatch({ type: 'guess', names: matcher.typed(text), targets });
    inputRef.current?.focus();
  };

  const voice = useVoice((transcript, isFinal) => {
    dispatch({ type: 'hear', names: matcher.spoken(transcript), targets, isFinal });
  });

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (input.trim()) guess(input);
  };

  const stopVoice = voice.stop;
  useEffect(() => {
    if (revealed || isEmpty) stopVoice();
  }, [revealed, isEmpty, stopVoice]);

  return (
    <div className="flex flex-col md:flex-row bg-card text-foreground transition-colors duration-300 shadow-sm overflow-hidden">
      <IntersectionSettings
        categories={categories}
        picks={picks}
        twoCategories={twoCategories}
        dispatch={dispatch}
        hardcore={hardcore}
        onHardcoreChange={setHardcore}
        suggestionsEnabled={suggestionsEnabled}
        onSuggestionsChange={setSuggestionsEnabled}
      />

      <main className="order-1 md:order-2 flex-1 min-w-0 overflow-y-auto">
        <header className="sticky top-0 bg-card/80 backdrop-blur-md z-30 px-5 sm:px-8 lg:px-12 py-4 lg:py-6 border-b border-border flex flex-col md:flex-row justify-between items-baseline gap-4 mb-6 transition-colors duration-300">
          <div className="flex flex-wrap items-center gap-3">
            <CategoryChip category={catA} />
            {twoCategories && (
              <>
                <span className="text-xl font-light">/</span>
                <CategoryChip category={catB} />
              </>
            )}
          </div>
          <div className="text-right">
            <div className="text-4xl font-bold tracking-tight">{found.size} / {targets.length}</div>
            <div className="text-[10px] text-foreground/40 font-bold tracking-widest">Progression</div>
          </div>
        </header>

        <div className="px-5 sm:px-8 lg:px-12 pt-0 pb-8 space-y-10">
          <section className="space-y-2 relative">
            <form onSubmit={submit} className="flex gap-2 items-end">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => dispatch({ type: 'input', value: e.target.value })}
                onKeyDown={(e) => e.key === 'Escape' && dispatch({ type: 'input', value: '' })}
                placeholder="Saisir une station..."
                disabled={revealed || isEmpty}
                autoComplete="off"
                spellCheck={false}
                className={`flex-1 min-w-0 w-full bg-transparent border-b-2 border-border py-2 text-2xl sm:text-3xl font-bold tracking-tight outline-none placeholder:text-foreground/20 transition-all font-parisine ${isEmpty ? 'opacity-20 cursor-not-allowed' : ''} ${errorShake ? 'animate-shake border-red-500' : ''}`}
              />
              <VoiceButton
                supported={voice.supported}
                disabled={revealed || isEmpty}
                listening={voice.listening}
                onToggle={voice.toggle}
                className="h-12"
              />
              {isEmpty && (
                <div className="absolute inset-0 flex items-center justify-start pointer-events-none">
                  <span className="text-red-500 text-xs font-black tracking-widest bg-card pr-4">
                    Attention : aucune station trouvée avec ces critères
                  </span>
                </div>
              )}
              {suggestions.length > 0 && (
                <div className="absolute top-full left-0 right-0 z-50 bg-card border border-border mt-1">
                  {suggestions.map(s => (
                    <button
                      type="button"
                      key={s.name}
                      onClick={() => guess(s.name)}
                      className="w-full text-left p-4 border-b border-border hover:bg-muted font-bold text-sm"
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
              )}
            </form>
            <VoiceStatus listening={voice.listening} transcript={voice.transcript} error={voice.error} />
            <div className="flex justify-between items-center text-[10px] font-medium text-foreground/40">
              <span>Entrée pour valider · Alt+V pour dicter</span>
              <button onClick={() => dispatch({ type: 'reveal' })} className="hover:text-foreground">Afficher les réponses</button>
            </div>
          </section>

          <StationGrid byName={byName} targets={targets} found={found} revealed={revealed} />
        </div>
      </main>
    </div>
  );
}

function CategoryChip({ category }: { category?: Category }) {
  return (
    <span
      className="px-3 py-1 border border-border font-bold text-sm"
      style={{ backgroundColor: category?.colors.background ?? 'var(--card)', color: category?.colors.text ?? 'var(--foreground)' }}
    >
      {category?.name}
    </span>
  );
}
