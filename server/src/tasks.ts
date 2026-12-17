import { randomUUID } from "node:crypto";
import { Router } from "express";
import { taskInputSchema, taskOrderSchema, taskUpdateSchema, type TaskRecord } from "@studybuddy/shared";
import { transaction, type DB } from "./db";
import { HttpError, notFound } from "./errors";

interface TaskRow {
  id: string;
  course_id: string;
  title: string;
  type: TaskRecord["type"];
  due_date: string;
  estimated_hours: number | null;
  importance: 1 | 2 | 3;
  status: TaskRecord["status"];
  manual_rank: number | null;
  completed_at: string | null;
  grade: number | null;
  created_at: string;
}

const COLUMNS =
  "id, course_id, title, type, due_date, estimated_hours, importance, status, manual_rank, completed_at, grade, created_at";

const toTask = (r: TaskRow): TaskRecord => ({
  id: r.id,
  courseId: r.course_id,
  title: r.title,
  type: r.type,
  dueDate: r.due_date,
  ...(r.estimated_hours !== null && { estimatedHours: r.estimated_hours }),
  importance: r.importance,
  status: r.status,
  manualRank: r.manual_rank,
  completedAt: r.completed_at,
  ...(r.grade !== null && { grade: r.grade }),
  createdAt: r.created_at,
});

// As with courses, every query is scoped by user_id.
export function tasksRouter(db: DB): Router {
  const router = Router();

  const findOwned = (id: string, userId: string) =>
    db.prepare(`SELECT ${COLUMNS} FROM tasks WHERE id = ? AND user_id = ?`).get(id, userId) as TaskRow | undefined;

  // A task may only point at a course owned by the same user.
  const assertCourseOwned = (courseId: string, userId: string) => {
    if (!db.prepare("SELECT 1 FROM courses WHERE id = ? AND user_id = ?").get(courseId, userId)) {
      throw new HttpError(400, "Please fix the highlighted fields", { courseId: "Choose one of your courses" });
    }
  };

  const completedAtFor = (status: TaskRecord["status"], previous: string | null) =>
    status === "complete" ? (previous ?? new Date().toISOString()) : null;

  const assertGradable = (grade: number | null | undefined, status: TaskRecord["status"]) => {
    if (grade != null && status !== "complete") {
      throw new HttpError(400, "Please fix the highlighted fields", { grade: "Only completed tasks can be graded" });
    }
  };

  // GET /api/tasks?status=active|complete|all (default: all)
  router.get("/", (req, res) => {
    const filter = req.query.status;
    let where = "user_id = ?";
    if (filter === "active") where += " AND status != 'complete'";
    else if (filter === "complete") where += " AND status = 'complete'";
    const rows = db
      .prepare(`SELECT ${COLUMNS} FROM tasks WHERE ${where} ORDER BY due_date, id`)
      .all(req.userId!) as unknown as TaskRow[];
    res.json(rows.map(toTask));
  });

  router.post("/", (req, res) => {
    const input = taskInputSchema.parse(req.body);
    assertCourseOwned(input.courseId, req.userId!);
    const id = randomUUID();
    const status = input.status ?? "not_started";
    assertGradable(input.grade, status);
    db.prepare(
      `INSERT INTO tasks (id, user_id, course_id, title, type, due_date, estimated_hours, importance, status, completed_at, grade)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      req.userId!,
      input.courseId,
      input.title,
      input.type,
      input.dueDate,
      input.estimatedHours,
      input.importance,
      status,
      completedAtFor(status, null),
      input.grade ?? null
    );
    res.status(201).json(toTask(findOwned(id, req.userId!)!));
  });

  // Manual priority order. Body: { taskIds: [...] } listing active tasks top to bottom.
  router.put("/order", (req, res) => {
    const { taskIds } = taskOrderSchema.parse(req.body);
    const active = new Set(
      (
        db.prepare("SELECT id FROM tasks WHERE user_id = ? AND status != 'complete'").all(req.userId!) as {
          id: string;
        }[]
      ).map((r) => r.id)
    );
    if (new Set(taskIds).size !== taskIds.length || taskIds.some((id) => !active.has(id))) {
      throw new HttpError(400, "Order may only contain each of your active tasks once");
    }
    transaction(db, () => {
      db.prepare("UPDATE tasks SET manual_rank = NULL WHERE user_id = ?").run(req.userId!);
      const set = db.prepare("UPDATE tasks SET manual_rank = ? WHERE id = ? AND user_id = ?");
      taskIds.forEach((id, index) => set.run(index, id, req.userId!));
    });
    res.status(204).end();
  });

  // Reset to the suggested order.
  router.delete("/order", (req, res) => {
    db.prepare("UPDATE tasks SET manual_rank = NULL WHERE user_id = ?").run(req.userId!);
    res.status(204).end();
  });

  router.get("/:id", (req, res) => {
    const row = findOwned(req.params.id, req.userId!);
    if (!row) throw notFound("Task");
    res.json(toTask(row));
  });

  router.patch("/:id", (req, res) => {
    const existing = findOwned(req.params.id, req.userId!);
    if (!existing) throw notFound("Task");
    const input = taskUpdateSchema.parse(req.body);
    if (input.courseId !== undefined) assertCourseOwned(input.courseId, req.userId!);

    const status = input.status ?? existing.status;
    assertGradable(input.grade, status);
    db.prepare(
      `UPDATE tasks SET course_id = ?, title = ?, type = ?, due_date = ?, estimated_hours = ?, importance = ?,
         status = ?, completed_at = ?, grade = ?
       WHERE id = ? AND user_id = ?`
    ).run(
      input.courseId ?? existing.course_id,
      input.title ?? existing.title,
      input.type ?? existing.type,
      input.dueDate ?? existing.due_date,
      input.estimatedHours !== undefined ? input.estimatedHours : existing.estimated_hours,
      input.importance ?? existing.importance,
      status,
      completedAtFor(status, existing.completed_at),
      input.grade !== undefined ? input.grade : existing.grade,
      existing.id,
      req.userId!
    );
    res.json(toTask(findOwned(existing.id, req.userId!)!));
  });

  router.delete("/:id", (req, res) => {
    const result = db.prepare("DELETE FROM tasks WHERE id = ? AND user_id = ?").run(req.params.id, req.userId!);
    if (result.changes === 0) throw notFound("Task");
    res.status(204).end();
  });

  return router;
}
