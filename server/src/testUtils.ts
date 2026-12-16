import request from "supertest";
import { createApp } from "./app";
import { openDatabase } from "./db";

/** Fresh app with an in-memory database. */
export function makeApp() {
  return createApp(openDatabase(":memory:"));
}

/** Registers a user and returns an agent that keeps their session cookie. */
export async function signUp(app: ReturnType<typeof makeApp>, email = "student@example.com") {
  const agent = request.agent(app);
  await agent.post("/api/auth/register").send({ email, password: "password123" }).expect(201);
  return agent;
}

export const sampleTask = (courseId: string, extra: Record<string, unknown> = {}) => ({
  title: "Problem set 1",
  courseId,
  type: "assignment",
  dueDate: "2026-03-10",
  estimatedHours: 3,
  importance: 2,
  ...extra,
});
