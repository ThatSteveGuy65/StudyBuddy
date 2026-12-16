import { addDays, parseISODate, startOfWeek, toISODate } from "./dates";
import { buildPriorityView, type ManualRanked } from "./priority";

export interface PlanGroup<T> {
  key: string;
  label: string;
  tasks: T[];
  hours: number;
}

export interface WeeklyPlan<T> {
  weekStart: string;
  weekEnd: string;
  groups: PlanGroup<T>[];
  totalTasks: number;
  totalHours: number;
}

const DAY_FORMAT = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "short", day: "numeric" });

function hoursOf(tasks: { estimatedHours?: number }[]): number {
  return tasks.reduce((sum, t) => sum + (t.estimatedHours ?? 0), 0);
}

/**
 * Groups active tasks for one Monday–Sunday week. Each group keeps the user's
 * priority order. For the current week, overdue work gets its own group on top.
 * `weekOffset` = 0 is this week, 1 is next week, -1 last week.
 */
export function buildWeeklyPlan<T extends ManualRanked>(
  tasks: T[],
  today: Date,
  weekOffset = 0
): WeeklyPlan<T> {
  const { ordered } = buildPriorityView(tasks, today);
  const monday = addDays(startOfWeek(today), weekOffset * 7);
  const sunday = addDays(monday, 6);
  const weekStart = toISODate(monday);
  const weekEnd = toISODate(sunday);
  const todayISO = toISODate(today);

  const groups: PlanGroup<T>[] = [];

  if (weekOffset === 0) {
    const overdue = ordered.filter((t) => t.dueDate < todayISO);
    if (overdue.length) {
      groups.push({ key: "overdue", label: "Overdue", tasks: overdue, hours: hoursOf(overdue) });
    }
  }

  for (let i = 0; i < 7; i++) {
    const day = toISODate(addDays(monday, i));
    // Overdue items were already listed above, so skip past days of this week.
    if (weekOffset === 0 && day < todayISO) continue;
    const dayTasks = ordered.filter((t) => t.dueDate === day);
    groups.push({
      key: day,
      label: (day === todayISO ? "Today · " : "") + DAY_FORMAT.format(parseISODate(day)),
      tasks: dayTasks,
      hours: hoursOf(dayTasks),
    });
  }

  const all = groups.flatMap((g) => g.tasks);
  return { weekStart, weekEnd, groups, totalTasks: all.length, totalHours: hoursOf(all) };
}
