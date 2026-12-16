import type { Course, CourseInput, Credentials, TaskInput, TaskRecord, User } from "@studybuddy/shared";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public fields: Record<string, string> = {}
  ) {
    super(message);
  }
}

let onUnauthorized: (() => void) | null = null;
/** Called by AuthProvider so an expired session sends the user back to the sign-in page. */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: "same-origin",
      headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "Can't reach the server. Is it running?");
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith("/auth/")) onUnauthorized?.();
    throw new ApiError(res.status, data.error ?? `Request failed (${res.status})`, data.fields);
  }
  return data as T;
}

export type TaskPatch = Partial<TaskInput>;

export const api = {
  me: () => request<User>("GET", "/auth/me"),
  login: (c: Credentials) => request<User>("POST", "/auth/login", c),
  register: (c: Credentials) => request<User>("POST", "/auth/register", c),
  logout: () => request<void>("POST", "/auth/logout"),

  listCourses: () => request<Course[]>("GET", "/courses"),
  createCourse: (input: CourseInput) => request<Course>("POST", "/courses", input),
  updateCourse: (id: string, input: Partial<CourseInput>) => request<Course>("PATCH", `/courses/${id}`, input),
  deleteCourse: (id: string) => request<void>("DELETE", `/courses/${id}`),

  listTasks: (status?: "active" | "complete") =>
    request<TaskRecord[]>("GET", `/tasks${status ? `?status=${status}` : ""}`),
  getTask: (id: string) => request<TaskRecord>("GET", `/tasks/${id}`),
  createTask: (input: TaskInput) => request<TaskRecord>("POST", "/tasks", input),
  updateTask: (id: string, patch: TaskPatch) => request<TaskRecord>("PATCH", `/tasks/${id}`, patch),
  deleteTask: (id: string) => request<void>("DELETE", `/tasks/${id}`),
  saveOrder: (taskIds: string[]) => request<void>("PUT", "/tasks/order", { taskIds }),
  resetOrder: () => request<void>("DELETE", "/tasks/order"),
};
