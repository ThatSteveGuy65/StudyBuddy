import request from "supertest";
import { describe, expect, it } from "vitest";
import { makeApp, signUp } from "./testUtils";

describe("auth", () => {
  it("registers, reports the current user, logs out", async () => {
    const app = makeApp();
    const agent = await signUp(app);
    const me = await agent.get("/api/auth/me").expect(200);
    expect(me.body.email).toBe("student@example.com");
    expect(me.body).not.toHaveProperty("password_hash");

    await agent.post("/api/auth/logout").expect(204);
    await agent.get("/api/auth/me").expect(401);
  });

  it("logs in with the right password only", async () => {
    const app = makeApp();
    await signUp(app);
    await request(app).post("/api/auth/login").send({ email: "student@example.com", password: "wrongpass1" }).expect(401);
    const agent = request.agent(app);
    await agent.post("/api/auth/login").send({ email: "STUDENT@example.com", password: "password123" }).expect(200);
    await agent.get("/api/auth/me").expect(200);
  });

  it("rejects duplicate emails and weak passwords", async () => {
    const app = makeApp();
    await signUp(app);
    await request(app).post("/api/auth/register").send({ email: "student@example.com", password: "password123" }).expect(409);
    const res = await request(app).post("/api/auth/register").send({ email: "new@example.com", password: "short" }).expect(400);
    expect(res.body.fields.password).toMatch(/at least 8/);
  });

  it("sets an httpOnly session cookie", async () => {
    const res = await request(makeApp())
      .post("/api/auth/register")
      .send({ email: "a@example.com", password: "password123" });
    expect(String(res.headers["set-cookie"])).toMatch(/sb_session=.*HttpOnly/i);
  });

  it("blocks data routes when signed out", async () => {
    const app = makeApp();
    await request(app).get("/api/courses").expect(401);
    await request(app).get("/api/tasks").expect(401);
    await request(app).get("/api/tasks").set("Cookie", "sb_session=forged").expect(401);
  });
});
