import { describe, expect, it } from "vitest";
import { initialIntersectionState, intersectionReducer, type IntersectionAction } from "@/features/intersection/intersectionReducer";

const line = { group: "line", categoryId: "line-1", custom: "" } as const;
const geo = { group: "geo", categoryId: "intra", custom: "" } as const;
const targets = ["Nation", "Bastille"];
const run = (...actions: IntersectionAction[]) =>
  actions.reduce(intersectionReducer, initialIntersectionState([line, geo]));

const input = { type: "input", value: "bas" } as const;
const guess = (names: string[]): IntersectionAction => ({ type: "guess", names, targets });
const hear = (names: string[], isFinal = true): IntersectionAction => ({ type: "hear", names, targets, isFinal });

describe("intersectionReducer", () => {
  it("accepts just the first new target per submission, in alias lookup order", () => {
    const aliases = guess(["Anvers", "Bastille", "Nation"]);
    const first = run(input, aliases);
    expect([...first.found]).toEqual(["Bastille"]);
    expect(first.input).toBe("");
    const second = intersectionReducer(first, aliases);
    expect([...second.found]).toEqual(["Bastille", "Nation"]);
    expect([...first.found]).toEqual(["Bastille"]);
  });

  it("keeps the input and shakes on a typed miss or repeat", () => {
    expect(run(input, guess(["Anvers"]))).toMatchObject({ input: "bas", errorShake: true });
    const repeated = run(guess(["Nation"]), input, guess(["Nation"]));
    expect(repeated).toMatchObject({ input: "bas", errorShake: true });
    expect(intersectionReducer(repeated, { type: "clearError" }).errorShake).toBe(false);
  });

  it("records every spoken target once and leaves the input alone", () => {
    const state = run(input, hear(["Nation"], false), hear(["Nation", "Anvers", "Bastille"]));
    expect([...state.found]).toEqual(["Nation", "Bastille"]);
    expect(state.input).toBe("bas");
    expect(intersectionReducer(state, hear(["Bastille"]))).toBe(state);
    expect(state.errorShake).toBe(false);
  });

  it("only shakes for speech when a final result has no target", () => {
    expect(run(hear([], false)).errorShake).toBe(false);
    expect(run(hear(["Anvers"])).errorShake).toBe(true);
    expect(run(hear(["Nation"]), hear(["Nation", "Anvers"])).errorShake).toBe(false);
  });

  it("preserves the hidden second pick and ignores the active category count", () => {
    const state = run({ type: "count", two: false }, guess(["Nation"]));
    expect(intersectionReducer(state, { type: "count", two: false })).toBe(state);
    const changed = intersectionReducer(state, { type: "pick", index: 0, pick: geo });
    expect(changed.picks).toEqual([geo, geo]);
    expect(changed.twoCategories).toBe(false);
  });

  it("restarts on any new question, even when a shuffle repeats the same picks", () => {
    const revealed = run(guess(["Nation"]), input, { type: "reveal" });
    expect(revealed).toMatchObject({ input: "bas", revealed: true });
    expect([...revealed.found]).toEqual(["Nation"]);
    const actions: IntersectionAction[] = [
      { type: "count", two: false },
      { type: "pick", index: 1, pick: { group: "groups", categoryId: "group-custom", custom: "3bis" } },
      { type: "shuffle", picks: [line, geo] },
      { type: "restart" },
    ];
    for (const action of actions) {
      const next = intersectionReducer(revealed, action);
      expect(next).toMatchObject({ input: "", revealed: false });
      expect(next.found.size).toBe(0);
    }
  });
});
