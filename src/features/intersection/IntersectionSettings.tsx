import { memo, type Dispatch } from 'react';
import { Shuffle } from 'lucide-react';
import { LineBadge } from '@/components/LineBadge';
import {
  CATEGORY_GROUPS,
  GROUP_IDS,
  randomPick,
  selectedCategory,
  type Categories,
  type CategoryGroup,
  type CategoryPick,
} from '@/features/intersection/categories';
import type { IntersectionAction } from '@/features/intersection/intersectionReducer';

interface IntersectionSettingsProps {
  categories: Categories;
  picks: [CategoryPick, CategoryPick];
  twoCategories: boolean;
  dispatch: Dispatch<IntersectionAction>;
  hardcore: boolean;
  onHardcoreChange: (enabled: boolean) => void;
  suggestionsEnabled: boolean;
  onSuggestionsChange: (enabled: boolean) => void;
}

const sideButton =
  'w-full bg-card text-foreground py-2 text-[10px] font-black tracking-[0.2em] border border-border hover:bg-accent hover:text-accent-foreground transition-all';

export const IntersectionSettings = memo(function IntersectionSettings({
  categories, picks, twoCategories, dispatch, hardcore, onHardcoreChange, suggestionsEnabled, onSuggestionsChange,
}: IntersectionSettingsProps) {
  const indexes: (0 | 1)[] = twoCategories ? [0, 1] : [0];
  const shuffle = () => dispatch({ type: 'shuffle', picks: [randomPick(categories), randomPick(categories)] });
  return (
    <aside className="order-2 md:order-1 w-full md:w-[300px] bg-muted border-t md:border-t-0 md:border-r border-border p-5 sm:p-8 space-y-6 sm:space-y-10 shrink-0 flex flex-col transition-colors duration-300">
      <header className="border-b border-border pb-4">
        <h1 className="text-xl font-bold tracking-tight">Intersection</h1>
        <span className="text-[11px] text-foreground/50 font-medium">Entraînement / Intersection</span>
      </header>

      <div className="flex border border-border overflow-hidden">
        {[true, false].map(two => (
          <button
            key={String(two)}
            onClick={() => dispatch({ type: 'count', two })}
            className={`flex-1 py-2 text-[11px] font-bold transition-all ${twoCategories === two ? 'bg-accent text-accent-foreground' : 'bg-card hover:bg-muted'}`}
          >
            {two ? '2 catégories' : '1 catégorie'}
          </button>
        ))}
      </div>

      <div className="space-y-8 flex-1">
        <div className="space-y-4">
          {indexes.map(index => (
            <CategoryPicker
              key={index}
              label={`Catégorie ${index + 1}`}
              pick={picks[index]}
              categories={categories}
              onChange={pick => dispatch({ type: 'pick', index, pick })}
            />
          ))}
        </div>

        <div className="space-y-3 pt-4">
          <button onClick={shuffle} className={sideButton}>Tout mélanger</button>
          <button onClick={() => dispatch({ type: 'restart' })} className={sideButton}>Recommencer</button>
        </div>

        <div className="pt-6 border-t border-border space-y-3">
          <OptionToggle label="Hardcore" hint="nom exact" on={hardcore} onChange={onHardcoreChange} />
          <OptionToggle label="Suggestions" on={suggestionsEnabled && !hardcore} disabled={hardcore} onChange={onSuggestionsChange} />
        </div>
      </div>
    </aside>
  );
});

interface CategoryPickerProps {
  label: string;
  pick: CategoryPick;
  categories: Categories;
  onChange: (pick: CategoryPick) => void;
}

const selectClass = 'bg-card border border-border p-2 text-xs font-medium focus:outline-none appearance-none text-foreground truncate';

function CategoryPicker({ label, pick, categories, onChange }: CategoryPickerProps) {
  const category = selectedCategory(categories, pick);
  return (
    <div className="space-y-2">
      <label className="text-[10px] font-bold text-foreground/40 tracking-wider">{label}</label>
      <select value={pick.group} onChange={(e) => onChange(randomPick(categories, e.target.value as CategoryGroup))} className={`w-full ${selectClass}`}>
        {GROUP_IDS.map(id => <option key={id} value={id}>{CATEGORY_GROUPS[id]}</option>)}
      </select>
      <div className="flex gap-2 min-w-0">
        <select value={pick.categoryId} onChange={(e) => onChange({ ...pick, categoryId: e.target.value })} className={`flex-1 ${selectClass}`}>
          {categories[pick.group].map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <button onClick={() => onChange(randomPick(categories, pick.group))} title="Catégorie au hasard" className="border border-border aspect-square w-9 flex items-center justify-center bg-card hover:bg-accent hover:text-accent-foreground transition-all">
          <Shuffle size={14} />
        </button>
      </div>
      {category?.custom ? (
        <input
          type="text"
          value={pick.custom}
          onChange={(e) => onChange({ ...pick, custom: e.target.value })}
          placeholder={category.custom === 'arrondissements' ? 'Ex: 1, 2, 8, 15' : 'Ex: 1, 4, 14'}
          className="w-full bg-card border border-border p-2 text-xs font-medium focus:outline-none text-foreground placeholder:text-foreground/40"
        />
      ) : category?.items && pick.group === 'groups' ? (
        <div className="flex flex-wrap gap-1 mt-2 p-2 border border-border">
          {category.items.map(item => <LineBadge key={item} id={item} />)}
        </div>
      ) : null}
    </div>
  );
}

interface OptionToggleProps {
  label: string;
  hint?: string;
  on: boolean;
  disabled?: boolean;
  onChange: (on: boolean) => void;
}

function OptionToggle({ label, hint, on, disabled, onChange }: OptionToggleProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[11px] font-bold">
        {label}
        {hint && <span className="ml-1 font-medium text-foreground/40">({hint})</span>}
      </span>
      <button
        onClick={() => onChange(!on)}
        disabled={disabled}
        aria-pressed={on}
        aria-label={label}
        className={`border border-border px-3 py-1 text-[10px] font-bold transition-colors disabled:opacity-40 ${on ? 'bg-accent text-accent-foreground' : 'bg-card'}`}
      >
        {on ? 'Oui' : 'Non'}
      </button>
    </div>
  );
}
