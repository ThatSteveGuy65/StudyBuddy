import { randomUUID } from "node:crypto";
import { Router } from "express";
import { courseInputSchema, courseUpdateSchema, type Course } from "@studybuddy/shared";
import type { DB } from "./db";
import { notFound } from "./errors";

interface CourseRow {
  id: string;
  name: string;
  section: string | null;
  color: string | null;
}

const toCourse = (r: CourseRow): Course => ({ id: r.id, name: r.name, section: r.section, color: r.color });

// Every query is scoped by user_id, so one user can never see or change another's courses.
// Other users' rows return 404 rather than 403 so we don't reveal that they exist.
export function coursesRouter(db: DB): Router {
  const router = Router();
  const findOwned = (id: string, userId: string) =>
    db.prepare("SELECT id, name, section, color FROM courses WHERE id = ? AND user_id = ?").get(id, userId) as
      | CourseRow
      | undefined;

  router.get("/", (req, res) => {
    const rows = db
      .prepare("SELECT id, name, section, color FROM courses WHERE user_id = ? ORDER BY name COLLATE NOCASE")
      .all(req.userId!) as unknown as CourseRow[];
    res.json(rows.map(toCourse));
  });

  router.post("/", (req, res) => {
    const input = courseInputSchema.parse(req.body);
    const id = randomUUID();
    db.prepare("INSERT INTO courses (id, user_id, name, section, color) VALUES (?, ?, ?, ?, ?)").run(
      id,
      req.userId!,
      input.name,
      input.section,
      input.color
    );
    res.status(201).json(toCourse(findOwned(id, req.userId!)!));
  });

  router.get("/:id", (req, res) => {
    const row = findOwned(req.params.id, req.userId!);
    if (!row) throw notFound("Course");
    res.json(toCourse(row));
  });

  router.patch("/:id", (req, res) => {
    const existing = findOwned(req.params.id, req.userId!);
    if (!existing) throw notFound("Course");
    const input = courseUpdateSchema.parse(req.body);
    const merged = { ...existing, ...input };
    db.prepare("UPDATE courses SET name = ?, section = ?, color = ? WHERE id = ? AND user_id = ?").run(
      merged.name,
      merged.section,
      merged.color,
      existing.id,
      req.userId!
    );
    res.json(toCourse(findOwned(existing.id, req.userId!)!));
  });

  // Deleting a course also deletes its tasks (ON DELETE CASCADE).
  router.delete("/:id", (req, res) => {
    const result = db.prepare("DELETE FROM courses WHERE id = ? AND user_id = ?").run(req.params.id, req.userId!);
    if (result.changes === 0) throw notFound("Course");
    res.status(204).end();
  });

  return router;
}
