import { describe, expect, it } from "vitest";
import { buildPriorityView, moveItem, type ManualRanked } from "./priority";

const today = new Date(2026, 2, 10);

function t(id: string, dueDate: string, manualRank: number | null = null): ManualRanked {
  return { id, title: id, dueDate, importance: 2, status: "not_started", manualRank };
}

describe("buildPriorityView", () => {
  it("uses the suggested order when nothing was reordered", () => {
    const view = buildPriorityView([t("later", "2026-03-30"), t("soon", "2026-03-10")], today);
    expect(view.ordered.map((x) => x.id)).toEqual(["soon", "later"]);
    expect(view.differs).toBe(false);
  });

  it("applies the manual order and reports that it differs", () => {
    const view = buildPriorityView([t("later", "2026-03-30", 0), t("soon", "2026-03-10", 1)], today);
    expect(view.ordered.map((x) => x.id)).toEqual(["later", "soon"]);
    expect(view.differs).toBe(true);
    expect(view.suggestedPosition.get("later")).toBe(2);
  });

  it("keeps a new, unranked task at its suggested slot", () => {
    const view = buildPriorityView(
      [t("a", "2026-03-30", 0), t("b", "2026-03-20", 1), t("urgent", "2026-03-10")],
      today
    );
    // Suggested: urgent, b, a. Manual tasks swap among their slots; urgent stays first.
    expect(view.ordered.map((x) => x.id)).toEqual(["urgent", "a", "b"]);
  });

  it("ignores completed tasks", () => {
    const done = { ...t("done", "2026-03-10", 0), status: "complete" as const };
    expect(buildPriorityView([done, t("a", "2026-03-11")], today).ordered.map((x) => x.id)).toEqual(["a"]);
  });
});

describe("moveItem", () => {
  it("moves an item and leaves the original alone", () => {
    const items = ["a", "b", "c"];
    expect(moveItem(items, 2, 0)).toEqual(["c", "a", "b"]);
    expect(items).toEqual(["a", "b", "c"]);
  });

  it("ignores moves past either end", () => {
    expect(moveItem(["a", "b"], 0, -1)).toEqual(["a", "b"]);
    expect(moveItem(["a", "b"], 1, 2)).toEqual(["a", "b"]);
  });
});
