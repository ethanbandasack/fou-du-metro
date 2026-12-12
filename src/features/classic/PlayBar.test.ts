import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PlayBar } from "@/features/classic/PlayBar";
import { initialQuizState, type QuizState } from "@/features/classic/quizReducer";

function bar(quiz: QuizState) {
  return renderToStaticMarkup(createElement(PlayBar, {
    quiz,
    lastFoundNames: ["Nation"],
    voice: { supported: true, enabled: quiz.status === "running", listening: false, error: null, transcript: "", toggle: vi.fn() },
    dispatch: vi.fn(),
    onInput: vi.fn(),
  }));
}

describe("PlayBar", () => {
  const running: QuizState = { ...initialQuizState(4), status: "running", input: "bas", found: new Set(["nation"]) };

  it("shows a partial name, latest find and accurate progress while running", () => {
    const html = bar(running);
    expect(html).toContain('value="bas"');
    expect(html).toContain("✓ Nation");
    expect(html).toContain("1 / 4 gares (25%)");
    expect(html).toContain('aria-valuenow="1"');
    expect(html).toContain('aria-label="Pause"');
  });

  it("disables typing and dictation when paused", () => {
    const html = bar({ ...running, status: "paused" });
    expect(html).toMatch(/<input[^>]*disabled/);
    expect(html).toMatch(/<button[^>]*disabled[^>]*Dicter des gares/);
    expect(html).toContain('aria-label="Reprendre"');
  });

  it("distinguishes an empty selection from a finished game", () => {
    expect(bar(initialQuizState(0))).toMatch(/<button[^>]*disabled[^>]*>.*Lancer le quiz/);
    expect(bar({ ...running, status: "finished" })).toContain("Rejouer");
  });
});
