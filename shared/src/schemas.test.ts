import { describe, expect, it } from "vitest";
import { courseInputSchema, credentialsSchema, fieldErrors, isValidISODate, taskInputSchema } from "./schemas";

describe("isValidISODate", () => {
  it("accepts real dates and rejects impossible ones", () => {
    expect(isValidISODate("2028-02-29")).toBe(true);
    expect(isValidISODate("2026-02-29")).toBe(false);
    expect(isValidISODate("2026-13-01")).toBe(false);
    expect(isValidISODate("3/10/2026")).toBe(false);
  });
});

describe("taskInputSchema", () => {
  const valid = { title: "HW 1", courseId: "c1", type: "assignment", dueDate: "2026-03-10", importance: 2 };

  it("accepts a minimal task and fills defaults", () => {
    const parsed = taskInputSchema.parse(valid);
    expect(parsed.estimatedHours).toBeNull();
  });

  it("reports each missing required field", () => {
    const result = taskInputSchema.safeParse({ title: "  ", importance: 5 });
    expect(result.success).toBe(false);
    const errors = fieldErrors(result.error!);
    expect(Object.keys(errors).sort()).toEqual(["courseId", "dueDate", "importance", "title", "type"]);
    expect(errors.courseId).toBe("Course is required");
    expect(errors.dueDate).toBe("Enter a valid due date");
    expect(errors.title).toBe("Title is required");
  });

  it("rejects negative hours", () => {
    expect(taskInputSchema.safeParse({ ...valid, estimatedHours: -1 }).success).toBe(false);
  });
});

describe("courseInputSchema", () => {
  it("turns blank optional fields into null", () => {
    expect(courseInputSchema.parse({ name: " CS 101 ", section: "  " })).toEqual({ name: "CS 101", section: null, color: null });
  });
});

describe("credentialsSchema", () => {
  it("normalizes email and enforces password length", () => {
    expect(credentialsSchema.parse({ email: " A@B.com ", password: "12345678" }).email).toBe("a@b.com");
    expect(credentialsSchema.safeParse({ email: "a@b.com", password: "short" }).success).toBe(false);
  });
});
