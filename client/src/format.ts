import { daysUntilDue, parseISODate } from "@studybuddy/shared";

const SHORT_DATE = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" });

export function formatDate(iso: string): string {
  return SHORT_DATE.format(parseISODate(iso));
}

/** "Today", "Tomorrow", "In 3 days", "2 days overdue". */
export function relativeDue(dueDate: string, today: Date): string {
  const days = daysUntilDue(dueDate, today);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "1 day overdue";
  if (days < 0) return `${-days} days overdue`;
  return `In ${days} days`;
}

export function dueTone(dueDate: string, today: Date): "overdue" | "soon" | "normal" {
  const days = daysUntilDue(dueDate, today);
  if (days < 0) return "overdue";
  if (days <= 2) return "soon";
  return "normal";
}

export function formatHours(hours: number | undefined): string {
  if (hours === undefined) return "—";
  return `${Number.isInteger(hours) ? hours : hours.toFixed(1)}h`;
}
