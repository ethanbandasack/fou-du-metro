import { describe, expect, it } from "vitest";
import { initialQuizState, quizReducer, type QuizAction, type QuizState } from "@/features/classic/quizReducer";

const run = (actions: QuizAction[], state: QuizState = initialQuizState(3)) => actions.reduce(quizReducer, state);

describe("quizReducer", () => {
  it("starts idle with nothing found", () => {
    expect(initialQuizState(3)).toEqual({ status: "idle", total: 3, input: "", found: new Set(), lastFound: [], elapsedSeconds: 0 });
  });

  it("starts a fresh game", () => {
    const state = run([{ type: "start" }, { type: "guess", keys: ["a"] }, { type: "tick" }, { type: "start" }]);
    expect(state).toMatchObject({ status: "running", found: new Set(), elapsedSeconds: 0 });
  });

  it("clears typing only on a fresh match and leaves partial text alone during dictation", () => {
    const partial = run([{ type: "start" }, { type: "input", value: "na", keys: [] }]);
    expect(partial.input).toBe("na");
    const spoken = quizReducer(partial, { type: "guess", keys: ["a", "a"] });
    expect(spoken.input).toBe("na");
    expect(spoken.lastFound).toEqual(["a"]);
    const repeated = quizReducer(spoken, { type: "input", value: "Nation", keys: ["a"] });
    expect(repeated.input).toBe("Nation");
    expect(repeated.found).toBe(spoken.found);
    const fresh = quizReducer(repeated, { type: "input", value: "Bastille", keys: ["a", "b"] });
    expect(fresh.input).toBe("");
    expect([...fresh.found]).toEqual(["a", "b"]);
    expect([...spoken.found]).toEqual(["a"]);
    expect(fresh.lastFound).toEqual(["b"]);
  });

  it("retains a partial name on replay but clears it for a new selection", () => {
    const state = run([{ type: "start" }, { type: "input", value: "na", keys: [] }, { type: "stop" }]);
    expect(quizReducer(state, { type: "start" }).input).toBe("na");
    expect(quizReducer(state, { type: "reset", total: 3 }).input).toBe("");
  });

  it("counts time only while running", () => {
    const state = run([{ type: "tick" }, { type: "start" }, { type: "tick" }, { type: "togglePause" }, { type: "tick" }]);
    expect(state).toMatchObject({ status: "paused", elapsedSeconds: 1 });
  });

  it("records new keys once and remembers the latest ones", () => {
    const state = run([{ type: "start" }, { type: "guess", keys: ["a"] }, { type: "guess", keys: ["a", "b"] }]);
    expect([...state.found]).toEqual(["a", "b"]);
    expect(state.lastFound).toEqual(["b"]);
  });

  it("ignores guesses unless running", () => {
    expect(run([{ type: "guess", keys: ["a"] }]).found).toEqual(new Set());
    expect(run([{ type: "start" }, { type: "togglePause" }, { type: "guess", keys: ["a"] }]).found).toEqual(new Set());
  });

  it("finishes when every key is found", () => {
    const state = run([{ type: "start" }, { type: "guess", keys: ["a", "b"] }, { type: "guess", keys: ["c"] }]);
    expect(state.status).toBe("finished");
  });

  it("finishes on stop and keeps progress and time", () => {
    const state = run([{ type: "start" }, { type: "tick" }, { type: "guess", keys: ["a"] }, { type: "stop" }]);
    expect(state).toMatchObject({ status: "finished", found: new Set(["a"]), elapsedSeconds: 1 });
  });

  it("resets to idle with a new total", () => {
    const state = run([{ type: "start" }, { type: "guess", keys: ["a"] }, { type: "reset", total: 5 }]);
    expect(state).toEqual(initialQuizState(5));
  });
});
