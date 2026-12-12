import type { AnswerMatcher } from "@/domain/matching";
import { GROUPINGS, type Grouping } from "@/tui/progress";

export interface TuiState {
  input: string;
  /** Found answer keys, in discovery order. */
  found: string[];
  /** Keys found by the latest guess. */
  lastFound: string[];
  grouping: Grouping;
  /** First visible group row. */
  scroll: number;
  /** Message about the last submitted guess. */
  feedback: string;
  /** What the microphone heard last. */
  heard: string;
}

export type TuiAction =
  | { type: "type"; text: string }
  /** Text read in one go: a paste or the system dictation. */
  | { type: "paste"; text: string }
  /** The microphone's transcript so far, which grows until the recognizer starts a new one. */
  | { type: "hear"; transcript: string }
  | { type: "notice"; text: string }
  | { type: "backspace" }
  | { type: "clear" }
  | { type: "submit" }
  | { type: "nextGrouping" }
  | { type: "scroll"; delta: number; max: number };

export function initialTuiState(grouping: Grouping): TuiState {
  return { input: "", found: [], lastFound: [], grouping, scroll: 0, feedback: "", heard: "" };
}

/** Enough words for the longest name and what came just before it. */
const RECENT_WORDS = 24;

function record(state: TuiState, fresh: string[]): TuiState {
  return { ...state, found: [...state.found, ...fresh], lastFound: fresh, feedback: "" };
}

export function tuiReducer(state: TuiState, action: TuiAction, matcher: AnswerMatcher): TuiState {
  switch (action.type) {
    case "type":
    case "paste": {
      const input = state.input + action.text;
      const named = action.type === "paste" ? matcher.pasted(input) : matcher.typed(input);
      const fresh = named.filter((key) => !state.found.includes(key));
      if (fresh.length > 0) return record({ ...state, input: "" }, fresh);
      if (action.type === "paste" && named.length > 0) {
        return { ...state, input: "", feedback: `« ${input.trim()} » : déjà trouvée` };
      }
      return { ...state, input };
    }
    case "hear": {
      // Earlier words were read with earlier transcripts.
      const recent = action.transcript.split(/\s+/).slice(-RECENT_WORDS).join(" ");
      const fresh = matcher.spoken(recent).filter((key) => !state.found.includes(key));
      const heard = { ...state, heard: action.transcript };
      return fresh.length === 0 ? heard : record(heard, fresh);
    }
    case "notice":
      return { ...state, feedback: action.text };
    case "backspace":
      return { ...state, input: state.input.slice(0, -1) };
    case "clear":
      return { ...state, input: "" };
    case "submit": {
      const input = state.input.trim();
      if (!input) return state;
      const known = matcher.typed(input).length > 0;
      return { ...state, input: "", feedback: `« ${input} » : ${known ? "déjà trouvée" : "aucune gare"}` };
    }
    case "nextGrouping": {
      const next = GROUPINGS[(GROUPINGS.indexOf(state.grouping) + 1) % GROUPINGS.length];
      return { ...state, grouping: next, scroll: 0 };
    }
    case "scroll":
      return { ...state, scroll: Math.min(Math.max(0, state.scroll + action.delta), Math.max(0, action.max)) };
  }
}
