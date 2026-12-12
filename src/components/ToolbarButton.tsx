import type { LucideIcon } from 'lucide-react';

interface ToolbarButtonProps {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  /** Toggle state; omit for a plain action. */
  active?: boolean;
  className?: string;
}

/** Square toolbar button: icon only on phones (label in the tooltip), icon and label from 640 px. */
export function ToolbarButton({ icon: Icon, label, onClick, active, className = '' }: ToolbarButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={`flex items-center justify-center gap-2 h-10 px-3 border border-border text-[11px] font-bold transition-colors ${
        active ? 'bg-accent text-accent-foreground' : 'bg-card text-foreground hover:bg-muted'
      } ${className}`}
    >
      <Icon size={16} aria-hidden />
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
