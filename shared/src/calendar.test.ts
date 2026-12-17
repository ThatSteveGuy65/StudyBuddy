import { describe, expect, it } from "vitest";
import { buildCalendar } from "./calendar";
import type { Course, TaskRecord } from "./types";

const course: Course = { id: "c1", name: "CS 124", section: null, color: null };

function task(overrides: Partial<TaskRecord> = {}): TaskRecord {
  return {
    id: "t1", title: "Problem set", courseId: "c1", type: "assignment", dueDate: "2026-12-31",
    importance: 3, estimatedHours: 2, status: "not_started", manualRank: null, completedAt: null, createdAt: "",
    ...overrides,
  };
}

const now = new Date("2026-12-16T15:04:05.123Z");
const unfold = (ics: string) => ics.replace(/\r\n /g, "");

describe("buildCalendar", () => {
  it("creates an all-day event on the due date with a stable UID", () => {
    const ics = buildCalendar([task()], [course], now);
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("UID:t1@studybuddy\r\n");
    expect(ics).toContain("DTSTAMP:20261216T150405Z\r\n");
    expect(ics).toContain("DTSTART;VALUE=DATE:20261231\r\n");
    expect(ics).toContain("DTEND;VALUE=DATE:20270101\r\n");
    expect(ics).toContain("SUMMARY:Problem set (CS 124)\r\n");
    expect(ics).toContain("DESCRIPTION:Importance: High\\nStatus: Not started\\nEstimated work: 2h\r\n");
  });

  it("labels exams, escapes special characters and handles missing hours", () => {
    const ics = buildCalendar([task({ type: "exam", title: "Midterm; ch 1, 2", estimatedHours: undefined })], [course], now);
    expect(ics).toContain("SUMMARY:Exam: Midterm\\; ch 1\\, 2 (CS 124)\r\n");
    expect(ics).not.toContain("Estimated work");
  });

  it("folds long lines to 75 bytes without splitting characters", () => {
    const title = "Ünïcödé ".repeat(20);
    const ics = buildCalendar([task({ title })], [course], now);
    for (const line of ics.split("\r\n")) expect(unescape(encodeURIComponent(line)).length).toBeLessThanOrEqual(75);
    expect(unfold(ics)).toContain(`SUMMARY:${title} (CS 124)`);
  });

  it("returns an empty calendar when there are no tasks", () => {
    expect(buildCalendar([], [], now)).not.toContain("BEGIN:VEVENT");
  });
});
