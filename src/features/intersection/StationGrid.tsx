import { memo } from 'react';
import { LineBadge } from '@/components/LineBadge';
import type { Station } from '@/domain/network';

const DISPLAYED_LINE = /^(\d+(BIS)?|[A-E]|T\d+[AB]?|C1)$/i;

interface StationGridProps {
  byName: ReadonlyMap<string, Pick<Station, 'aliases' | 'lines'>>;
  targets: string[];
  found: ReadonlySet<string>;
  revealed: boolean;
}

export const StationGrid = memo(function StationGrid({ byName, targets, found, revealed }: StationGridProps) {
  const isEmpty = targets.length === 0;
  const visible = revealed ? targets : targets.filter(name => found.has(name));
  return (
    <>
      <section className="space-y-6">
        <h3 className="text-[11px] font-bold tracking-widest text-foreground/40">Stations à trouver</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-px bg-border border border-border">
          {visible.map(name => {
            const isFound = found.has(name);
            const station = byName.get(name);
            return (
              <div key={name} className={`bg-card p-5 flex flex-col justify-between h-32 font-parisine ${isFound ? '' : 'opacity-70 contrast-[0.8] italic'}`}>
                <div>
                  <span className="text-[11px] font-bold leading-tight block">{name}</span>
                  {station && station.aliases.length > 1 && (
                    <span className="text-[8px] text-foreground/40 block mt-0.5">
                      {station.aliases.filter(a => a !== name).join(' / ')}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1">
                  {station?.lines.filter(l => DISPLAYED_LINE.test(l)).map(l => <LineBadge key={l} id={l} />)}
                </div>
              </div>
            );
          })}
          {!revealed && Array.from({ length: targets.length - found.size }, (_, i) => (
            <div key={`remaining-${i}`} className="bg-card p-5 h-32 flex items-center justify-center text-foreground/20 select-none" aria-hidden>
              ●●●●●
            </div>
          ))}
        </div>

        {isEmpty && (
          <div className="py-32 text-center border-2 border-dashed border-red-500/20 bg-red-500/5">
            <p className="text-red-600 font-black text-xs tracking-[0.2em]">Intersection vide</p>
            <p className="text-[10px] text-red-400 mt-2 font-medium">Veuillez modifier vos critères de recherche dans la barre latérale</p>
          </div>
        )}
      </section>

      {!isEmpty && found.size === targets.length && (
        <div className="bg-card text-foreground py-12 px-6 text-center border border-border">
          <h4 className="text-3xl font-bold tracking-tight mb-2 font-parisine">Quiz terminé</h4>
          <p className="text-[10px] font-black tracking-[0.3em] opacity-40">Toutes les stations ont été identifiées</p>
        </div>
      )}
    </>
  );
});
