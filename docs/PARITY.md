# Quiz parity checks

Run the smallest relevant Vitest suite after changing a helper, then `npm run check`.
For UI changes, stop the dev server, run `npm run build` and use `npm start` in a
fresh browser profile. Compare the same dataset, date and stored preferences on
both revisions. The static page uses an empty date until hydration.

## Shared rules

- On the 2026-12-12 dataset and date, classic and terminal play 321 metro keys,
  or 369 with future lines. On 2027-01-31 the default becomes 325. Intersection
  uses open metro stations by name, so its counts can differ from classic.
- Try a prefix, a complete name, a duplicate, a unique part of a dashed name and
  two names in one transcript. In hardcore, typing requires accents and the whole
  name. Dictation tolerates differences in spelling but still needs all words.
- Use fake speech recognition. Replace both `SpeechRecognition` and
  `webkitSpeechRecognition` before navigation. Send interim and final results,
  a silence and a permission error. Check Alt+V, automatic restart after silence,
  and cleanup on pause, reveal or leaving the active quiz.

## Classic

1. Start, type `Nation`, pause, resume and finish. Check focus, the clock, the
   latest find, all matching rows, progress and the replay button. Stopping with
   partial text retains it on replay. A new selection or difficulty clears it.
2. Open and close the settings and scores panels, toggle Solutions, and expand
   or hide one line. These actions keep progress. Writing a changed selection,
   map or connections setting currently resets the game, including when another
   tab writes the setting. Preserve this distinction until a separate UX change.
3. Zoom, pan and recenter the map. Toggle unknown dots and future lines. Check
   that future connections stay hidden by default. Check sticky headers and the
   toolbar at desktop and phone widths.
4. With a test player in browser storage, stop from pause and complete a short
   line. Each nonempty game saves once. Guests and empty games save nothing.
   Check legacy player and score formats, reload, and deletion.

### Map and table

- On the default network, finding `Nation` reveals four rows and highlights
  four dots. Zoom in until labels appear. There should be one label for Nation.
  Hide unknown dots, then reveal all answers and compare found and missed dots.
- Double-click and use the wheel away from the center. The point under the
  cursor stays fixed during zoom. Drag, recenter and change the selection.
  Changing only the difficulty keeps the current map position.
- Toggle answers and collapse one line, then find a station on a different
  line. Manual choices persist. A completed line with no manual choice
  collapses. Badges with the same abbreviation share one visual slot while the
  accessible label includes all visible line names.
- For timing comparisons, use the same station sequence and viewport on both
  builds. Measure the input event through the progress update and pointer
  movement through the SVG viewBox change separately from painting.

## Intersection

1. Select one category and line 1. Submit `Nation`, then repeat it. A typed
   guess accepts the first new target and clears only a successful input. A
   duplicate or miss shakes the field. Escape clears it.
2. Dictate multiple names while typing. Only targets count, once each, and
   typed text remains. Only a final transcript without any target shakes.
3. Change the category count, a pick, a custom list, shuffle or restart. Each
   new question clears input, finds and reveal. Re-selecting the active count
   keeps progress. Hardcore hides suggestions and keeps progress.
4. Check an empty intersection, revealing answers and completing a question.
   Cards follow network order even when guesses arrive out of order.

## Terminal

Run `npm run tui -- --lines 1 --no-color`. Try typing and pasting, Tab through
all five groupings, scroll and quit. Pasted text uses typed matching. With the
fake listener described in [AGENTS.md](../AGENTS.md), check that `--voice`
accepts growing transcripts without losing a partially typed name.

Keep changes to the framework or dependencies, public routes, storage shapes,
station identity or the build-time network boundary in dedicated migrations.
