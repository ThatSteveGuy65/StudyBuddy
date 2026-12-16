import { existsSync } from "node:fs";
import express from "express";
import cookieParser from "cookie-parser";
import { authRouter, loadSession, requireAuth } from "./auth";
import { coursesRouter } from "./courses";
import type { DB } from "./db";
import { errorHandler, HttpError } from "./errors";
import { tasksRouter } from "./tasks";

export interface AppOptions {
  /** Folder with the built React app to serve (production only). */
  staticDir?: string;
}

export function createApp(db: DB, options: AppOptions = {}) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());
  app.use(loadSession(db));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });
  app.use("/api/auth", authRouter(db));
  app.use("/api/courses", requireAuth, coursesRouter(db));
  app.use("/api/tasks", requireAuth, tasksRouter(db));
  app.use("/api", () => {
    throw new HttpError(404, "Not found");
  });

  if (options.staticDir && existsSync(options.staticDir)) {
    app.use(express.static(options.staticDir));
    // Let React Router handle client-side routes.
    app.get(/^(?!\/api).*/, (_req, res) => res.sendFile("index.html", { root: options.staticDir }));
  }

  app.use(errorHandler);
  return app;
}
