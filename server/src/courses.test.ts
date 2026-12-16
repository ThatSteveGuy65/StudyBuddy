import { describe, expect, it } from "vitest";
import { makeApp, sampleTask, signUp } from "./testUtils";

describe("courses", () => {
  it("creates, lists, edits and deletes a course", async () => {
    const agent = await signUp(makeApp());
    const created = await agent.post("/api/courses").send({ name: "CS 124", section: "AL1", color: "#3366ff" }).expect(201);
    expect(created.body).toMatchObject({ name: "CS 124", section: "AL1", color: "#3366ff" });

    const list = await agent.get("/api/courses").expect(200);
    expect(list.body).toHaveLength(1);

    const edited = await agent.patch(`/api/courses/${created.body.id}`).send({ section: "" }).expect(200);
    expect(edited.body).toMatchObject({ name: "CS 124", section: null });

    await agent.delete(`/api/courses/${created.body.id}`).expect(204);
    await agent.get(`/api/courses/${created.body.id}`).expect(404);
  });

  it("requires a name", async () => {
    const agent = await signUp(makeApp());
    const res = await agent.post("/api/courses").send({ name: "  " }).expect(400);
    expect(res.body.fields).toEqual({ name: "Course name is required" });
  });

  it("deletes a course's tasks with it", async () => {
    const agent = await signUp(makeApp());
    const course = await agent.post("/api/courses").send({ name: "MATH 241" });
    await agent.post("/api/tasks").send(sampleTask(course.body.id)).expect(201);
    await agent.delete(`/api/courses/${course.body.id}`).expect(204);
    expect((await agent.get("/api/tasks")).body).toEqual([]);
  });
});
