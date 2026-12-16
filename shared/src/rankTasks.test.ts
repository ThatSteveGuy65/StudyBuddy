import { describe, expect, it } from "vitest";
import { calculatePriority, daysUntilDue, rankTasks, type Task } from "./rankTasks";

const today = new Date(2026, 2, 10); // March 10, 2026 (local)

function task(id: string, dueDate: string, importance: 1 | 2 | 3, estimatedHours?: number, status: Task["status"] = "not_started"): Task {
  return { id, title: id, dueDate, importance, estimatedHours, status };
}

describe("daysUntilDue", () => {
  it("counts calendar days from today", () => {
    expect(daysUntilDue("2026-03-10", today)).toBe(0);
    expect(daysUntilDue("2026-03-11", today)).toBe(1);
    expect(daysUntilDue("2026-03-09", today)).toBe(-1);
  });

  it("is not thrown off by a daylight-saving change", () => {
    // US DST starts March 8, 2026.
    expect(daysUntilDue("2026-03-09", new Date(2026, 2, 7))).toBe(2);
  });
});

describe("calculatePriority", () => {
  it("treats a missing estimate as 0 hours", () => {
    expect(calculatePriority(task("a", "2026-03-20", 1), today)).toBe(10 + 20);
  });

  it("caps effort at 10 hours", () => {
    expect(calculatePriority(task("a", "2026-03-20", 1, 50), today)).toBe(10 + 20 + 20);
  });
});

describe("rankTasks", () => {
  it("ranks the design-notes sample assignments", () => {
    const tasks = [
      task("reading-response", "2026-03-09", 1, 1), // overdue: 100+20+2 = 122
      task("problem-set", "2026-03-10", 3, 5), //      today:   90+60+10 = 160
      task("lab-report", "2026-03-11", 2, 3), //       tomorrow: 70+40+6 = 116
      task("final-project", "2026-03-17", 3, 10), //   7 days:  40+60+20 = 120
      task("quiz-practice", "2026-03-13", 3, 2), //    3 days:  40+60+4  = 104
    ];
    expect(rankTasks(tasks, today).map((t) => t.id)).toEqual([
      "problem-set",
      "reading-response",
      "final-project",
      "lab-report",
      "quiz-practice",
    ]);
  });

  it("excludes completed tasks", () => {
    const tasks = [task("a", "2026-03-10", 3, 1, "complete"), task("b", "2026-03-20", 1)];
    expect(rankTasks(tasks, today).map((t) => t.id)).toEqual(["b"]);
  });

  it("keeps in-progress tasks", () => {
    expect(rankTasks([task("a", "2026-03-10", 1, 0, "in_progress")], today)).toHaveLength(1);
  });

  it("breaks score ties by earlier due date, then by id", () => {
    // Both 3-7 days out with same importance and effort => same score.
    const tasks = [task("z", "2026-03-15", 2, 1), task("y", "2026-03-14", 2, 1), task("x", "2026-03-14", 2, 1)];
    expect(rankTasks(tasks, today).map((t) => t.id)).toEqual(["x", "y", "z"]);
  });

  it("does not mutate the input and preserves extra fields", () => {
    const tasks = [{ ...task("a", "2026-03-20", 1), course: "CS 101" }, { ...task("b", "2026-03-10", 3), course: "MATH" }];
    const snapshot = tasks.map((t) => t.id);
    const ranked = rankTasks(tasks, today);
    expect(tasks.map((t) => t.id)).toEqual(snapshot);
    expect(ranked[0].course).toBe("MATH");
  });
});
