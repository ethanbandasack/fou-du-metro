'use client';

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { BookOpen, CalendarClock, Eye, EyeOff, Flame, LogIn, LogOut, Map as MapIcon, Settings, Trophy, User as UserIcon } from 'lucide-react';
import { ToolbarButton } from '@/components/ToolbarButton';
import { formatDuration } from '@/domain/format';
import { createMatcher } from '@/domain/matching';
import type { Line } from '@/domain/network';
import { LoginModal } from '@/features/auth/LoginModal';
import { useAuth } from '@/features/auth/useAuth';
import { LineFilter } from '@/features/classic/LineFilter';
import { QuizTable } from '@/features/classic/QuizTable';
import { initialQuizState, quizReducer } from '@/features/classic/quizReducer';
import { PlayBar } from '@/features/classic/PlayBar';
import { ScoresPanel } from '@/features/classic/ScoresPanel';
import { useQuizScores } from '@/features/classic/useQuizScores';
import { answersOf, openLineIds, selectLines } from '@/domain/selection';
import { DEFAULT_SETTINGS, parseStoredSettings, SETTINGS_STORAGE_KEY, type QuizSettings } from '@/features/classic/settings';
import { StationMap } from '@/features/map/StationMap';
import { useVoice } from '@/features/voice/useVoice';
import { useHardcore } from '@/hooks/useHardcore';
import { useLocalStorageState } from '@/hooks/useLocalStorageState';
import { useToday } from '@/hooks/useToday';

export function QuizGame({ lines }: { lines: Line[] }) {
  const { player, loading: authLoading, login, logout } = useAuth();
  const [settings, setSettings] = useLocalStorageState<QuizSettings>(SETTINGS_STORAGE_KEY, DEFAULT_SETTINGS, parseStoredSettings);
  const [showSettings, setShowSettings] = useState(false);
  const [showScores, setShowScores] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [showAllAnswers, setShowAllAnswers] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);

  const today = useToday();
  const { selectedLines, selectedModes, includeFuture } = settings;
  const playLines = useMemo(
    () => selectLines(lines, { selectedLines, selectedModes, includeFuture, today }),
    [lines, selectedLines, selectedModes, includeFuture, today]
  );
  const openLines = useMemo(() => openLineIds(lines, today), [lines, today]);
  const answers = useMemo(() => answersOf(playLines), [playLines]);
  const [hardcore, setHardcore] = useHardcore();
  const matcher = useMemo(() => createMatcher(answers, hardcore), [answers, hardcore]);
  const namesByKey = useMemo(() => new Map(answers.map(a => [a.key, a.names[0]])), [answers]);

  const [quiz, dispatch] = useReducer(quizReducer, answers.length, initialQuizState);
  const isComplete = quiz.total > 0 && quiz.found.size === quiz.total;

  // A new selection or a change of difficulty starts a new game.
  const [quizRules, setQuizRules] = useState({ answers, hardcore });
  if (quizRules.answers !== answers || quizRules.hardcore !== hardcore) {
    setQuizRules({ answers, hardcore });
    dispatch({ type: 'reset', total: answers.length });
  }

  // Clock
  useEffect(() => {
    if (quiz.status !== 'running') return;
    const id = setInterval(() => dispatch({ type: 'tick' }), 1000);
    return () => clearInterval(id);
  }, [quiz.status]);

  // Focus the input whenever play (re)starts
  useEffect(() => {
    if (quiz.status === 'running') inputRef.current?.focus();
  }, [quiz.status]);

  const { scores, deleteScore, clearScores } = useQuizScores(quiz, settings, player, hardcore);

  // Line headers stick below this header: expose its height to CSS
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const update = () => document.documentElement.style.setProperty('--quiz-header-height', `${el.offsetHeight}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Voice: every station named in what the player says counts as typed.
  const voice = useVoice((transcript) => {
    if (quiz.status !== 'running') return;
    const keys = matcher.spoken(transcript);
    if (keys.length > 0) dispatch({ type: 'guess', keys });
  });
  const stopVoice = voice.stop;
  useEffect(() => {
    if (quiz.status !== 'running') stopVoice();
  }, [quiz.status, stopVoice]);

  const updateSettings = (patch: Partial<QuizSettings>) => setSettings(prev => ({ ...prev, ...patch }));
  const setShowUnfound = useCallback((showUnfoundOnMap: boolean) => {
    setSettings(prev => ({ ...prev, showUnfoundOnMap }));
  }, [setSettings]);

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center gap-2 mb-3">
        {authLoading ? null : player ? (
          <>
            <span className="h-10 flex items-center gap-1 px-2 text-sm text-foreground/60">
              <UserIcon size={16} aria-hidden />
              {player.username}
            </span>
            <ToolbarButton icon={LogOut} label="Déconnexion" onClick={logout} />
          </>
        ) : (
          <ToolbarButton icon={LogIn} label="Connexion" onClick={() => setShowLogin(true)} />
        )}
        <ToolbarButton icon={Settings} label="Paramètres" active={showSettings} onClick={() => setShowSettings(!showSettings)} />
        <ToolbarButton icon={Trophy} label="Scores" active={showScores} onClick={() => setShowScores(!showScores)} />
        <ToolbarButton
          icon={settings.showConnections ? Eye : EyeOff}
          label="Correspondances"
          active={settings.showConnections}
          onClick={() => updateSettings({ showConnections: !settings.showConnections })}
        />
        <ToolbarButton icon={MapIcon} label="Carte" active={settings.showMap} onClick={() => updateSettings({ showMap: !settings.showMap })} />
        <ToolbarButton icon={BookOpen} label="Solutions" active={showAllAnswers} onClick={() => setShowAllAnswers(!showAllAnswers)} />
        <ToolbarButton icon={Flame} label="Hardcore" active={hardcore} onClick={() => setHardcore(!hardcore)} />
        <ToolbarButton
          icon={CalendarClock}
          label="Lignes futures"
          active={settings.includeFuture}
          onClick={() => updateSettings({ includeFuture: !settings.includeFuture })}
        />
      </div>

      <PlayBar
        ref={headerRef}
        quiz={quiz}
        inputRef={inputRef}
        lastFoundNames={quiz.lastFound.map(key => namesByKey.get(key) ?? key)}
        voice={voice}
        onInput={value => dispatch({ type: 'input', value, keys: matcher.typed(value) })}
        onStart={() => dispatch({ type: 'start' })}
        onTogglePause={() => dispatch({ type: 'togglePause' })}
        onStop={() => dispatch({ type: 'stop' })}
      />

      {showLogin && <LoginModal onLogin={login} onClose={() => setShowLogin(false)} />}

      <div className="pt-6 space-y-6">
        {showSettings && (
          <LineFilter
            lines={settings.includeFuture ? lines : lines.filter(line => openLines.has(line.id))}
            selectedLines={settings.selectedLines}
            selectedModes={settings.selectedModes}
            onSelectionChange={(selectedLines) => updateSettings({ selectedLines })}
            onModeChange={(selectedModes) => updateSettings({ selectedModes })}
          />
        )}

        {showScores && (
          <ScoresPanel
            scores={scores}
            canEdit={player !== null}
            onDelete={deleteScore}
            onClear={clearScores}
            onClose={() => setShowScores(false)}
          />
        )}

        {quiz.status === 'finished' && isComplete && (
          <div className="space-y-4">
            <div className="bg-green-500/10 border-2 border-green-500 p-6 text-center">
              <Trophy size={48} className="mx-auto text-green-600 mb-4" />
              <h2 className="text-2xl font-bold text-green-700 dark:text-green-400 mb-2 font-parisine">Félicitations !</h2>
              <p className="text-green-700 dark:text-green-400 font-bold uppercase text-[10px] tracking-widest">
                Vous avez identifié les {quiz.total} gares en {formatDuration(quiz.elapsedSeconds)} !
              </p>
            </div>
            {!player && (
              <div className="bg-yellow-500/10 border-2 border-yellow-500 p-4 text-center">
                <p className="font-bold uppercase text-xs text-yellow-700 dark:text-yellow-400 mb-2">Score non sauvegardé</p>
                <p className="text-yellow-700 dark:text-yellow-400 text-[10px] mb-3 font-bold uppercase">
                  Connectez-vous pour suivre votre progression !
                </p>
                <button
                  onClick={() => setShowLogin(true)}
                  className="bg-yellow-500 text-white border-2 border-yellow-600 px-4 py-2 font-black uppercase text-[10px] hover:bg-yellow-600 transition-colors"
                >
                  Se connecter pour sauvegarder
                </button>
              </div>
            )}
          </div>
        )}

        {settings.showMap && playLines.length > 0 && (
          <StationMap
            lines={playLines}
            found={quiz.found}
            highlighted={quiz.lastFound}
            revealAll={showAllAnswers || quiz.status === 'finished'}
            showUnfound={settings.showUnfoundOnMap}
            onShowUnfoundChange={setShowUnfound}
          />
        )}

        {playLines.length > 0 ? (
          <QuizTable
            lines={playLines}
            found={quiz.found}
            showAllAnswers={showAllAnswers}
            gameEnded={quiz.status === 'finished'}
            showConnections={settings.showConnections}
            isAuthenticated={player !== null}
            openLines={settings.includeFuture ? undefined : openLines}
          />
        ) : (
          <div className="text-center py-12">
            <Settings size={64} className="mx-auto text-foreground/30 mb-4" />
            <h3 className="text-xl font-black uppercase text-foreground mb-2">Aucune gare disponible</h3>
            <p className="text-foreground/50 mb-4 font-bold uppercase text-[10px] tracking-widest">
              Sélectionnez des modes de transport et/ou des lignes dans les paramètres pour commencer le quiz.
            </p>
            <button
              onClick={() => setShowSettings(true)}
              className="px-6 py-3 bg-accent text-accent-foreground border-2 border-border font-black uppercase tracking-widest text-xs hover:opacity-80 transition-colors"
            >
              Ouvrir les paramètres
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
