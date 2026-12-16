import { beforeEach, describe, expect, it } from "vitest";
import type { Agent } from "supertest";
import { makeApp, sampleTask, signUp } from "./testUtils";

// Feature 8: a signed-in user can only reach their own data, no matter what the client sends.
describe("user separation", () => {
  let alice: Agent;
  let bob: Agent;
  let aliceCourse: string;
  let aliceTask: string;

  beforeEach(async () => {
    const app = makeApp();
    alice = await signUp(app, "alice@example.com");
    bob = await signUp(app, "bob@example.com");
    aliceCourse = (await alice.post("/api/courses").send({ name: "Alice's course" })).body.id;
    aliceTask = (await alice.post("/api/tasks").send(sampleTask(aliceCourse))).body.id;
  });

  it("hides other users' data from lists", async () => {
    expect((await bob.get("/api/courses")).body).toEqual([]);
    expect((await bob.get("/api/tasks")).body).toEqual([]);
  });

  it("returns 404 for another user's course", async () => {
    await bob.get(`/api/courses/${aliceCourse}`).expect(404);
    await bob.patch(`/api/courses/${aliceCourse}`).send({ name: "hacked" }).expect(404);
    await bob.delete(`/api/courses/${aliceCourse}`).expect(404);
  });

  it("returns 404 for another user's task", async () => {
    await bob.get(`/api/tasks/${aliceTask}`).expect(404);
    await bob.patch(`/api/tasks/${aliceTask}`).send({ status: "complete" }).expect(404);
    await bob.delete(`/api/tasks/${aliceTask}`).expect(404);
  });

  it("will not attach a task to another user's course", async () => {
    await bob.post("/api/tasks").send(sampleTask(aliceCourse)).expect(400);
    const bobCourse = (await bob.post("/api/courses").send({ name: "Bob's" })).body.id;
    const bobTask = (await bob.post("/api/tasks").send(sampleTask(bobCourse))).body.id;
    await bob.patch(`/api/tasks/${bobTask}`).send({ courseId: aliceCourse }).expect(400);
  });

  it("will not reorder or reset another user's tasks", async () => {
    await alice.put("/api/tasks/order").send({ taskIds: [aliceTask] }).expect(204);
    await bob.put("/api/tasks/order").send({ taskIds: [aliceTask] }).expect(400);
    await bob.delete("/api/tasks/order").expect(204);
    expect((await alice.get(`/api/tasks/${aliceTask}`)).body.manualRank).toBe(0);
  });

  it("leaves Alice's data untouched after Bob's attempts", async () => {
    await bob.delete(`/api/courses/${aliceCourse}`);
    await bob.patch(`/api/tasks/${aliceTask}`).send({ title: "hacked" });
    expect((await alice.get(`/api/tasks/${aliceTask}`)).body.title).toBe("Problem set 1");
  });
});
