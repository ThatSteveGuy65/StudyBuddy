import type { Task } from "./rankTasks";
import type { TaskType } from "./schemas";

export interface User {
  id: string;
  email: string;
}

export interface Course {
  id: string;
  name: string;
  section: string | null;
  color: string | null;
}

/** A task as returned by the API. Extends the ranking model's Task. */
export interface TaskRecord extends Task {
  courseId: string;
  type: TaskType;
  /** Position in the user's manual order, or null if they never reordered it. */
  manualRank: number | null;
  completedAt: string | null;
  /** Percentage score, absent until the user enters one. */
  grade?: number;
  createdAt: string;
}

export const IMPORTANCE_LABELS: Record<1 | 2 | 3, string> = { 1: "Low", 2: "Medium", 3: "High" };
export const STATUS_LABELS: Record<Task["status"], string> = {
  not_started: "Not started",
  in_progress: "In progress",
  complete: "Complete",
};
