import { addDays, parseISODate, toISODate } from "./dates";
import { IMPORTANCE_LABELS, STATUS_LABELS, type Course, type TaskRecord } from "./types";

/**
 * Builds an iCalendar (.ics) file with one all-day event per task on its due date.
 * UIDs are stable per task, so re-importing updates events instead of duplicating them
 * in calendars that honor UIDs (Apple, Outlook; Google imports may still duplicate).
 */
export function buildCalendar(tasks: TaskRecord[], courses: Course[], now: Date = new Date()): string {
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//StudyBuddy//Tasks//EN",
    "CALSCALE:GREGORIAN",
    "X-WR-CALNAME:StudyBuddy",
  ];

  for (const task of tasks) {
    const course = courseById.get(task.courseId);
    const prefix = task.type === "exam" ? "Exam: " : "";
    const summary = course ? `${prefix}${task.title} (${course.name})` : `${prefix}${task.title}`;
    const details = [
      `Importance: ${IMPORTANCE_LABELS[task.importance]}`,
      `Status: ${STATUS_LABELS[task.status]}`,
    ];
    if (task.estimatedHours !== undefined) details.push(`Estimated work: ${task.estimatedHours}h`);

    lines.push(
      "BEGIN:VEVENT",
      `UID:${task.id}@studybuddy`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compactDate(task.dueDate)}`,
      `DTEND;VALUE=DATE:${compactDate(toISODate(addDays(parseISODate(task.dueDate), 1)))}`,
      `SUMMARY:${escapeText(summary)}`,
      `DESCRIPTION:${escapeText(details.join("\n"))}`,
      "TRANSP:TRANSPARENT",
      "END:VEVENT"
    );
  }

  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}

function compactDate(iso: string): string {
  return iso.replace(/-/g, "");
}

/** RFC 5545 §3.3.11: escape backslash, semicolon, comma and newlines. */
function escapeText(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** RFC 5545 §3.1: lines longer than 75 bytes are folded with CRLF + space, never splitting a character. */
function foldLine(line: string): string {
  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  for (const char of line) {
    const size = utf8Length(char);
    const limit = parts.length === 0 ? 75 : 74; // continuation lines start with a space
    if (bytes + size > limit) {
      parts.push(current);
      current = "";
      bytes = 0;
    }
    current += char;
    bytes += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

function utf8Length(char: string): number {
  const code = char.codePointAt(0)!;
  return code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
}
