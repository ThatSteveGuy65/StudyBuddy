
export interface Task {
  id: string;
  title: string;
  dueDate: string;
  estimatedHours?: number;
  importance: 1 | 2 | 3;
  status: "not_started" | "in_progress" | "complete";
}

export function daysUntilDue(dueDate: string, today: Date): number {
  const [year, month, day] = dueDate.split("-").map(Number);

  const due = Date.UTC(year, month - 1, day);
  const current = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  return Math.round((due - current) / (1000 * 60 * 60 * 24));
}

export function calculatePriority(task: Task, today: Date): number {
  const daysLeft = daysUntilDue(task.dueDate, today);

  let dueScore: number;

  if (daysLeft < 0) {
    dueScore = 100;
  } else if (daysLeft === 0) {
    dueScore = 90;
  } else if (daysLeft <= 2) {
    dueScore = 70;
  } else if (daysLeft <= 7) {
    dueScore = 40;
  } else {
    dueScore = 10;
  }

  const importanceScore = task.importance * 20;
  const effortScore = Math.min(task.estimatedHours ?? 0, 10) * 2;

  return dueScore + importanceScore + effortScore;
}

// Generic so callers keep any extra fields (course, type, ...) on their tasks.
export function rankTasks<T extends Task>(tasks: T[], today: Date): T[] {
  return tasks
    .filter((task) => task.status !== "complete")
    .sort((a, b) => {
      const scoreA = calculatePriority(a, today);
      const scoreB = calculatePriority(b, today);

      if (scoreA !== scoreB) {
        return scoreB - scoreA;
      }

      const dateDifference =
        daysUntilDue(a.dueDate, today) -
        daysUntilDue(b.dueDate, today);

      if (dateDifference !== 0) {
        return dateDifference;
      }

      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });
}
