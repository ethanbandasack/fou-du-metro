# Architecture

Le Fou du Métro is a Next.js 16 (App Router) app with a static home page. All
network data is read at build time and passed to client components as plain
objects.

## Layers

```
src/
  data/       raw data: stations.csv, lines/*.yaml, corridors.json  (see DATA.md)
  domain/     pure TypeScript, no React / Next / Node APIs
  server/     Node-only code reading files (build time, API route, CLI)
  features/   one folder per feature: React components + hooks + pure helpers
  components/ UI shared by several features
  hooks/      generic React hooks
  app/        Next.js routes, kept thin
  tui/        terminal version with a Swift helper for live dictation on macOS
scripts/      data maintenance (communes, audit, import, transfer zones)
```

Dependencies point inwards: `app -> features -> domain`, `server -> domain`,
`tui -> server, domain`.
`domain` never imports from another layer.

## Data flow

```
stations.csv ──parseStationsCsv──┐
lines/*.yaml ──(server)──────────┼─ buildNetwork ─> Network { lines, stations }
corridors.json ─────────┘
```

`src/app/page.tsx` calls `loadNetwork()` on the server and renders `HomePage`.
`HomePage` is the client entry point for both quizzes. Components and hooks it
imports inherit that boundary. The page is prerendered, so data changes require
a rebuild or the dev server. During hydration `useToday` switches from the empty
server date to the current UTC date for station openings.

## Domain vocabulary

| Term | Meaning | Type |
|------|---------|------|
| Stop | a station as served by one line (one CSV row kept by the line's YAML order) | `Stop` |
| Line | ordered stops of one line, with label and official colors | `Line` |
| Station | an interchange: the CSV rows of one official transfer zone (`zone`) | `Station` |
| Corridor | hand-curated walking link between two zones: adds connections, never merges stations | `Corridor` |
| Key | `normalizeName(name)`: stops sharing a key are found together in the classic quiz | `Stop.key` |
| Answer | something to find: a key plus every name that designates it | `Answer` |

## Modules

- `domain/lines.ts`: modes, line ids (`3B` -> `3bis`), IDFM palette, labels, sort order.
- `domain/names.ts`: name normalization; `phoneticKey`, roughly how a French name sounds.
- `domain/csv.ts`: strict parser and writer for `stations.csv` (throws with a line number).
- `domain/network.ts` groups rows by transfer zone. It indexes every alias in network order,
  links nearby corridor ends, and uses the same reachable stops for connections and station flags.
- `domain/selection.ts` filters lines and stations by mode, line and opening date.
  `classicSelection` gives the browser and terminal the same lines, answer keys and feedback names.
- `domain/matching.ts` provides `createMatcher` for one set of answers and difficulty.
  Typing matches a full name or a unique part of a dashed or parenthesised name. Pasting
  into the terminal scans several names using the same rules. Hardcore requires full names
  with accents. The first transcript builds a separate index for phonetic matches and
  close spellings. Dictation in hardcore still requires every word. Both classic clients
  use `recordAnswers` to count new keys once in discovery order.
- `domain/format.ts` formats durations and UTC opening dates.
- `domain/geo.ts` projects coordinates to kilometres, frames and pans the view,
  handles zoom around a point and splits line paths at branch jumps.
- In `features/classic`, `quizReducer` owns the round, input, found keys and clock.
  `useClassicQuiz` connects it to the selection, timer and dictation. `useQuizScores` saves
  a nonempty result for a logged-in player when the round enters the finished state.
  `PlayBar` handles focus and measurement. `QuizTable` tracks per-line display choices.
  Each `StationRow` receives its own result so unaffected rows can be reused.
- In `features/intersection`, `categories.ts` builds choices and filters targets.
  `stationIndex.ts` indexes names and aliases for cards and suggestions.
  `intersectionReducer` handles question changes, guesses, dictation and reveal.
  `IntersectionSettings` edits the choices and `StationGrid` shows cards in network order.
- In `features/map`, `geometry.ts` projects stops once per selection. `useMapView`
  handles pointer gestures and zoom. Panning only changes the SVG viewBox.
  `MapLayers` draws a dot per stop and, when zoomed in, one label per known key.
- `features/voice/voiceSession.ts` wraps the Web Speech API and restarts after silence.
  `useVoice` keeps the session in sync with the active quiz and passes transcripts to the
  latest handler. Both quizzes use the same controls and Alt+V shortcut.
- `features/auth`: optional login by code (`/api/auth`, users in the untracked `src/data/users.json`).
- In `tui/`, `options.ts` parses CLI flags and `main.ts` handles the keyboard and screen.
  `state.ts` handles input, discoveries, grouping and scroll. `progress.ts` keeps the same
  rows until the grouping or found keys change. `render.ts` draws stations in line order
  or alphabetically when grouped by first letter. On first use of `--voice`, `voice.ts`
  compiles `listen.swift` into `node_modules/.cache` and streams transcripts as `hear` actions.
- `hooks/useLocalStorageState.ts`: localStorage through `useSyncExternalStore`, shared by every
  component using a key (scores, player, settings); `hooks/useHardcore.ts` is one such shared flag.

## Data maintenance

`server/loadNetwork.ts` reads each file once. `server/lineFiles.ts` keeps the original
YAML fields alongside the normalized line order so the importer can save a changed
station list. Only the normalized order enters `buildNetwork`.

The scripts use `server/idfm/client.ts` for exports and `server/communes.ts` for
geographic lookups. The IDFM parsers in `official.ts` and the matching and import
rules in `audit.ts`, `dedupe.ts`, `importRows.ts` and `order.ts` run without network
access. Matching and insertion share the distance calculation in `distance.ts`.
The map uses a separate projection for SVG coordinates.

See [Testing maintenance changes](DATA.md#testing-maintenance-changes) for comparing
script runs against fixed responses without modifying the repository data.

## Testing

`npm test` runs Vitest on `src/**/*.test.ts`. Test pure helpers and reducers directly.
`server/loadNetwork.test.ts` checks the real dataset, including counts and connections.
Focused render tests check component markup with `renderToStaticMarkup`. Follow the
[quiz parity checks](PARITY.md) for hydration, interaction, speech and terminal behavior.

## Conventions

- Test first for any logic change (red, green, refactor).
- Conventional Commits, one concern per commit.
- UI text in French; code, comments and commits in English.
