import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { buildCategories } from "@/features/intersection/categories";
import { IntersectionSettings } from "@/features/intersection/IntersectionSettings";

function settings(twoCategories: boolean, hardcore: boolean) {
  return renderToStaticMarkup(createElement(IntersectionSettings, {
    categories: buildCategories([]),
    picks: [
      { group: "groups", categoryId: "group-custom", custom: "3bis, 7bis" },
      { group: "arr_group", categoryId: "arr-custom", custom: "1, 2" },
    ],
    twoCategories,
    dispatch: vi.fn(),
    hardcore,
    onHardcoreChange: vi.fn(),
    suggestionsEnabled: true,
    onSuggestionsChange: vi.fn(),
  }));
}

describe("IntersectionSettings", () => {
  it("only exposes the custom lists of active categories", () => {
    const single = settings(false, false);
    expect(single).toContain('value="3bis, 7bis"');
    expect(single).not.toContain('value="1, 2"');
    expect(settings(true, false)).toContain('value="1, 2"');
  });

  it("turns off suggestions in hardcore even when the preference is on", () => {
    const toggle = (hardcore: boolean) => settings(true, hardcore).match(/<button[^>]*aria-label="Suggestions"[^>]*>/)?.[0];
    expect(toggle(false)).toContain('aria-pressed="true"');
    expect(toggle(true)).toContain('aria-pressed="false"');
    expect(toggle(true)).toContain("disabled");
  });
});
