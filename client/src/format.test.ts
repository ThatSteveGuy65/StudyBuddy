import { describe, expect, it } from "vitest";
import { dueTone, formatHours, relativeDue } from "./format";

const today = new Date(2026, 2, 10);

describe("format helpers", () => {
  it("describes due dates relative to today", () => {
    expect(relativeDue("2026-03-10", today)).toBe("Today");
    expect(relativeDue("2026-03-11", today)).toBe("Tomorrow");
    expect(relativeDue("2026-03-15", today)).toBe("In 5 days");
    expect(relativeDue("2026-03-09", today)).toBe("1 day overdue");
    expect(relativeDue("2026-03-07", today)).toBe("3 days overdue");
  });

  it("colors overdue and soon-due work", () => {
    expect(dueTone("2026-03-09", today)).toBe("overdue");
    expect(dueTone("2026-03-12", today)).toBe("soon");
    expect(dueTone("2026-03-20", today)).toBe("normal");
  });

  it("formats hours", () => {
    expect(formatHours(undefined)).toBe("—");
    expect(formatHours(3)).toBe("3h");
    expect(formatHours(2.25)).toBe("2.3h");
  });
});
