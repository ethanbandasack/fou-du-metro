import type { CategoryPick } from "@/features/intersection/categories";

type Picks = [CategoryPick, CategoryPick];

interface IntersectionState {
  picks: Picks;
  twoCategories: boolean;
  found: ReadonlySet<string>;
  input: string;
  revealed: boolean;
  errorShake: boolean;
}

export type IntersectionAction =
  | { type: "pick"; index: 0 | 1; pick: CategoryPick }
  | { type: "shuffle"; picks: Picks }
  | { type: "count"; two: boolean }
  | { type: "restart" }
  | { type: "input"; value: string }
  | { type: "guess"; names: string[]; targets: string[] }
  | { type: "hear"; names: string[]; targets: string[]; isFinal: boolean }
  | { type: "clearError" }
  | { type: "reveal" };

function emptyRound() {
  return { input: "", found: new Set<string>(), revealed: false };
}

export function initialIntersectionState(picks: Picks): IntersectionState {
  return { picks, twoCategories: true, errorShake: false, ...emptyRound() };
}

export function intersectionReducer(state: IntersectionState, action: IntersectionAction): IntersectionState {
  switch (action.type) {
    case "pick": {
      const picks: Picks = [...state.picks];
      picks[action.index] = action.pick;
      return { ...state, picks, ...emptyRound() };
    }
    case "shuffle":
      return { ...state, picks: action.picks, ...emptyRound() };
    case "count":
      return state.twoCategories === action.two ? state : { ...state, twoCategories: action.two, ...emptyRound() };
    case "restart":
      return { ...state, ...emptyRound() };
    case "input":
      return { ...state, input: action.value };
    case "guess": {
      const next = action.names.find((name) => action.targets.includes(name) && !state.found.has(name));
      if (!next) return { ...state, errorShake: true };
      return { ...state, found: new Set(state.found).add(next), input: "" };
    }
    case "hear": {
      const named = action.names.filter((name) => action.targets.includes(name));
      if (action.isFinal && named.length === 0) return { ...state, errorShake: true };
      if (named.every((name) => state.found.has(name))) return state;
      return { ...state, found: new Set([...state.found, ...named]) };
    }
    case "clearError":
      return { ...state, errorShake: false };
    case "reveal":
      return { ...state, revealed: true };
  }
}
