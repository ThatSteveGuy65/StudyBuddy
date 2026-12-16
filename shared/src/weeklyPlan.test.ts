import { describe, expect, it } from "vitest";
import type { ManualRanked } from "./priority";
import { buildWeeklyPlan } from "./weeklyPlan";

const wednesday = new Date(2026, 2, 11); // Wed March 11, 2026

function t(id: string, dueDate: string, estimatedHours?: number): ManualRanked {
  return { id, title: id, dueDate, importance: 2, status: "not_started", estimatedHours, manualRank: null };
}

describe("buildWeeklyPlan", () => {
  const tasks = [
    t("overdue", "2026-03-02", 1),
    t("today", "2026-03-11", 2),
    t("sunday", "2026-03-15", 3),
    t("next-week", "2026-03-17", 4),
  ];

  it("shows overdue work, then today through Sunday, for the current week", () => {
    const plan = buildWeeklyPlan(tasks, wednesday);
    expect(plan.weekStart).toBe("2026-03-09");
    expect(plan.weekEnd).toBe("2026-03-15");
    expect(plan.groups.map((g) => g.key)).toEqual([
      "overdue",
      "2026-03-11",
      "2026-03-12",
      "2026-03-13",
      "2026-03-14",
      "2026-03-15",
    ]);
    expect(plan.groups[0].tasks.map((x) => x.id)).toEqual(["overdue"]);
    expect(plan.groups[1].label).toMatch(/^Today/);
    expect(plan.totalTasks).toBe(3);
    expect(plan.totalHours).toBe(6);
  });

  it("shows all seven days for next week", () => {
    const plan = buildWeeklyPlan(tasks, wednesday, 1);
    expect(plan.weekStart).toBe("2026-03-16");
    expect(plan.groups).toHaveLength(7);
    expect(plan.groups.flatMap((g) => g.tasks).map((x) => x.id)).toEqual(["next-week"]);
  });

  it("treats Sunday as the end of the week", () => {
    const plan = buildWeeklyPlan(tasks, new Date(2026, 2, 15));
    expect(plan.weekStart).toBe("2026-03-09");
  });
});
