import { describe, expect, it } from "vitest";
import { makeApp, sampleTask, signUp } from "./testUtils";

async function setup() {
  const agent = await signUp(makeApp());
  const course = await agent.post("/api/courses").send({ name: "CS 124" });
  return { agent, courseId: course.body.id as string };
}

describe("tasks", () => {
  it("creates a task with defaults", async () => {
    const { agent, courseId } = await setup();
    const res = await agent.post("/api/tasks").send(sampleTask(courseId)).expect(201);
    expect(res.body).toMatchObject({
      title: "Problem set 1",
      courseId,
      status: "not_started",
      estimatedHours: 3,
      manualRank: null,
      completedAt: null,
    });
  });

  it("omits estimatedHours when not given", async () => {
    const { agent, courseId } = await setup();
    const res = await agent.post("/api/tasks").send(sampleTask(courseId, { estimatedHours: null })).expect(201);
    expect(res.body).not.toHaveProperty("estimatedHours");
  });

  it("validates required fields", async () => {
    const { agent } = await setup();
    const res = await agent.post("/api/tasks").send({ title: "", dueDate: "2026-02-30" }).expect(400);
    expect(Object.keys(res.body.fields).sort()).toEqual(["courseId", "dueDate", "importance", "title", "type"]);
  });

  it("tracks progress and moves completed tasks to their own list", async () => {
    const { agent, courseId } = await setup();
    const { body: task } = await agent.post("/api/tasks").send(sampleTask(courseId));

    await agent.patch(`/api/tasks/${task.id}`).send({ status: "in_progress" }).expect(200);
    const done = await agent.patch(`/api/tasks/${task.id}`).send({ status: "complete" }).expect(200);
    expect(done.body.completedAt).toBeTruthy();

    expect((await agent.get("/api/tasks?status=active")).body).toEqual([]);
    expect((await agent.get("/api/tasks?status=complete")).body).toHaveLength(1);

    const reopened = await agent.patch(`/api/tasks/${task.id}`).send({ status: "not_started" }).expect(200);
    expect(reopened.body.completedAt).toBeNull();
  });

  it("edits and deletes a task", async () => {
    const { agent, courseId } = await setup();
    const { body: task } = await agent.post("/api/tasks").send(sampleTask(courseId));
    const edited = await agent
      .patch(`/api/tasks/${task.id}`)
      .send({ title: "Midterm", type: "exam", estimatedHours: null })
      .expect(200);
    expect(edited.body).toMatchObject({ title: "Midterm", type: "exam", dueDate: "2026-03-10" });
    expect(edited.body).not.toHaveProperty("estimatedHours");

    await agent.delete(`/api/tasks/${task.id}`).expect(204);
    await agent.get(`/api/tasks/${task.id}`).expect(404);
  });

  it("grades completed tasks only", async () => {
    const { agent, courseId } = await setup();
    const { body: task } = await agent.post("/api/tasks").send(sampleTask(courseId));
    const url = `/api/tasks/${task.id}`;

    await agent.patch(url).send({ grade: 90 }).expect(400);
    await agent.patch(url).send({ status: "complete" }).expect(200);
    expect((await agent.patch(url).send({ grade: 92.5 }).expect(200)).body.grade).toBe(92.5);
    await agent.patch(url).send({ grade: 151 }).expect(400);

    // Unrelated edits and reopening keep the grade.
    expect((await agent.patch(url).send({ status: "in_progress" })).body.grade).toBe(92.5);
    await agent.patch(url).send({ status: "complete" }).expect(200);
    expect((await agent.patch(url).send({ grade: null })).body).not.toHaveProperty("grade");
  });

  it("saves and resets a manual order", async () => {
    const { agent, courseId } = await setup();
    const a = (await agent.post("/api/tasks").send(sampleTask(courseId, { title: "A" }))).body;
    const b = (await agent.post("/api/tasks").send(sampleTask(courseId, { title: "B" }))).body;

    await agent.put("/api/tasks/order").send({ taskIds: [b.id, a.id] }).expect(204);
    const ranks = Object.fromEntries((await agent.get("/api/tasks")).body.map((t: any) => [t.title, t.manualRank]));
    expect(ranks).toEqual({ A: 1, B: 0 });

    await agent.put("/api/tasks/order").send({ taskIds: [a.id, a.id] }).expect(400);

    await agent.delete("/api/tasks/order").expect(204);
    expect((await agent.get("/api/tasks")).body.every((t: any) => t.manualRank === null)).toBe(true);
  });
});
