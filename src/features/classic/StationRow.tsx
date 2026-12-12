import { memo } from 'react';
import { LineBadge } from '@/components/LineBadge';
import { lineShortId } from '@/domain/lines';
import type { Stop } from '@/domain/network';

interface StationRowProps {
  stop: Stop;
  guessed: boolean;
  reveal: boolean;
  gameEnded: boolean;
  showConnections: boolean;
  openLines?: ReadonlySet<string>;
}

const Connections = memo(function Connections({ ids, openLines }: { ids: string[]; openLines?: ReadonlySet<string> }) {
  const visible = openLines ? ids.filter(id => openLines.has(id)) : ids;
  const badges = new Map(visible.map(id => [lineShortId(id), id]));
  return (
    <td className="px-3 py-2">
      <div className="flex flex-wrap gap-1" aria-label={`Correspondances : ${visible.join(', ') || 'aucune'}`}>
        {badges.size > 0
          ? [...badges.values()].map(id => <LineBadge key={id} id={id} size="sm" />)
          : <span className="text-sm text-foreground/30">-</span>}
      </div>
    </td>
  );
});

/** Pass only this stop's result so finding another station leaves the row alone. */
export const StationRow = memo(function StationRow({
  stop, guessed, reveal, gameEnded, showConnections, openLines,
}: StationRowProps) {
  const rowClass = guessed ? 'bg-green-500/10' : gameEnded ? 'bg-red-500/10' : '';
  const nameClass = guessed ? 'text-green-600' : gameEnded ? 'text-red-600' : 'text-blue-600';
  return (
    <tr className={rowClass}>
      <td className="px-3 py-2 text-sm">
        {guessed || reveal || gameEnded ? (
          <span className={`${nameClass} font-medium font-parisine`}>{stop.name}</span>
        ) : (
          <span className="text-foreground/30 select-none">●●●●●</span>
        )}
      </td>
      {showConnections && <Connections ids={stop.connections} openLines={openLines} />}
    </tr>
  );
});
