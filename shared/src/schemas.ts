import { z } from "zod";

export const TASK_TYPES = ["assignment", "exam"] as const;
export const TASK_STATUSES = ["not_started", "in_progress", "complete"] as const;
export const IMPORTANCE_LEVELS = [1, 2, 3] as const;

export type TaskType = (typeof TASK_TYPES)[number];
export type TaskStatus = (typeof TASK_STATUSES)[number];
export type Importance = (typeof IMPORTANCE_LEVELS)[number];

/** True when `value` is a real calendar date in YYYY-MM-DD form (rejects 2026-02-30). */
export function isValidISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** Optional text: trims, and turns "" into null so blank inputs are stored as "not set". */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Must be at most ${max} characters`)
    .nullish()
    .transform((v) => (v ? v : null));

export const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address")),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(200, "Password is too long"),
});

export const courseInputSchema = z.object({
  name: z.string("Course name is required").trim().min(1, "Course name is required").max(100, "Course name is too long"),
  section: optionalText(50),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Color must look like #3366ff")
    .nullish()
    .transform((v) => v ?? null),
});
export const courseUpdateSchema = courseInputSchema.partial();

export const taskInputSchema = z.object({
  title: z.string("Title is required").trim().min(1, "Title is required").max(200, "Title is too long"),
  courseId: z.string("Course is required").min(1, "Course is required"),
  type: z.enum(TASK_TYPES, "Type must be assignment or exam"),
  dueDate: z.string("Enter a valid due date").refine(isValidISODate, "Enter a valid due date"),
  estimatedHours: z
    .number("Estimated hours must be a number")
    .min(0, "Estimated hours cannot be negative")
    .max(1000, "Estimated hours is too large")
    .nullish()
    .transform((v) => v ?? null),
  importance: z.union(
    [z.literal(1), z.literal(2), z.literal(3)],
    "Importance must be 1 (low), 2 (medium) or 3 (high)"
  ),
  status: z.enum(TASK_STATUSES, "Invalid status").optional(),
  /** Percentage score. Above 100 allows for extra credit; null clears it. */
  grade: z
    .number("Grade must be a number")
    .min(0, "Grade cannot be negative")
    .max(150, "Grade cannot be over 150")
    .nullable()
    .optional(),
});
export const taskUpdateSchema = taskInputSchema.partial();

export const taskOrderSchema = z.object({
  taskIds: z.array(z.string()).max(2000),
});

export type Credentials = z.input<typeof credentialsSchema>;
export type CourseInput = z.input<typeof courseInputSchema>;
export type TaskInput = z.input<typeof taskInputSchema>;

/** Flattens a ZodError into { fieldName: firstMessage } for forms and API responses. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.length ? issue.path.join(".") : "_form";
    if (!(key in out)) out[key] = issue.message;
  }
  return out;
}
