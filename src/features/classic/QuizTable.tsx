import { memo, useState } from 'react';
import { Eye, EyeOff, ChevronDown, ChevronRight } from 'lucide-react';
import type { Line } from '@/domain/network';
import { StationRow } from '@/features/classic/StationRow';

interface QuizTableProps {
  lines: Line[];
  found: ReadonlySet<string>;
  showAllAnswers: boolean;
  gameEnded: boolean;
  showConnections: boolean;
  isAuthenticated: boolean;
  /** Omit to show connections to future lines too. */
  openLines?: ReadonlySet<string>;
}

export const QuizTable = memo(function QuizTable({
  lines, found, showAllAnswers, gameEnded, showConnections, isAuthenticated, openLines,
}: QuizTableProps) {
  // Only store manual overrides. Completed lines collapse by default.
  const [reveals, setReveals] = useState(() => new Map<string, boolean>());
  const [collapseChoices, setCollapseChoices] = useState(() => new Map<string, boolean>());

  // Split lines into 2 to 4 columns
  const numberOfColumns = Math.min(4, Math.max(2, lines.length));
  const linesPerColumn = Math.ceil(lines.length / numberOfColumns);

  return (
    <div className={`grid gap-6 grid-cols-1 md:grid-cols-2 ${numberOfColumns > 2 ? 'lg:grid-cols-3 xl:grid-cols-4' : 'lg:grid-cols-2'}`}>
      {Array.from({ length: numberOfColumns }, (_, i) => (
        <div key={i} className="space-y-4">
          {lines.slice(i * linesPerColumn, (i + 1) * linesPerColumn).map(line => {
            const count = line.stops.filter(stop => found.has(stop.key)).length;
            const isLineCompleted = count === line.stops.length;
            const showAnswers = reveals.get(line.id) ?? false;
            const collapsed = collapseChoices.get(line.id) ?? (isLineCompleted && count > 0);

            return (
              <div key={line.id} className={`border border-border rounded-lg ${isLineCompleted ? 'bg-green-500/10' : ''}`}>
                <div
                  className={`sticky z-30 rounded-t-lg pt-2 ${isLineCompleted ? 'bg-green-500/20' : 'bg-muted'}`}
                  style={{ top: 'calc(var(--nav-height) + var(--quiz-header-height, 100px) + 8px)' }}
                >
                  <div className="h-1 w-full" style={{ backgroundColor: line.colors.background }} />
                  <div className={`px-3 py-2 border-b border-border flex justify-between items-center ${isLineCompleted ? 'bg-green-500/10' : 'bg-muted'}`}>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setCollapseChoices(prev => new Map(prev).set(line.id, !collapsed))}
                        className="text-foreground/60 hover:text-foreground transition-colors"
                        title={collapsed ? "Développer la ligne" : "Réduire la ligne"}
                      >
                        {collapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
                      </button>
                      <h4 className={`font-medium text-sm ${isLineCompleted ? 'text-green-600' : 'text-foreground'}`}>
                        {line.label}
                      </h4>
                      <span className={`text-xs px-2 py-1 rounded ${isLineCompleted ? 'bg-green-500/20 text-green-600' : 'bg-muted text-foreground/60'}`}>
                        {count} / {line.stops.length}
                      </span>
                    </div>
                    {!isAuthenticated && (
                      <button
                        onClick={() => setReveals(prev => new Map(prev).set(line.id, !prev.get(line.id)))}
                        className="text-foreground/60 hover:text-foreground transition-colors"
                        title={showAnswers ? "Masquer les réponses" : "Afficher les réponses"}
                      >
                        {showAnswers ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    )}
                  </div>
                </div>
                {!collapsed && (
                  <div className="rounded-b-lg overflow-hidden">
                    <table className="w-full">
                      <thead>
                        <tr className="bg-muted">
                          <th className="px-3 py-2 text-left text-xs font-medium text-foreground/60 tracking-wider">Gare</th>
                          {showConnections && (
                            <th className="px-3 py-2 text-left text-xs font-medium text-foreground/60 tracking-wider">Correspondances</th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="bg-card divide-y divide-border">
                        {line.stops.map(stop => (
                          <StationRow
                            key={stop.id}
                            stop={stop}
                            guessed={found.has(stop.key)}
                            reveal={showAllAnswers || showAnswers}
                            gameEnded={gameEnded}
                            showConnections={showConnections}
                            openLines={openLines}
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
});
