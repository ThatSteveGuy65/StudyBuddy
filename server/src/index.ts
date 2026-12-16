import { fileURLToPath } from "node:url";
import { createApp } from "./app";
import { openDatabase } from "./db";

const port = Number(process.env.PORT ?? 3001);
const dbPath = process.env.DATABASE_PATH ?? fileURLToPath(new URL("../data/studybuddy.db", import.meta.url));
const staticDir = fileURLToPath(new URL("../../client/dist", import.meta.url));

const db = openDatabase(dbPath);
const app = createApp(db, { staticDir: process.env.NODE_ENV === "production" ? staticDir : undefined });

app.listen(port, () => {
  console.log(`StudyBuddy API listening on http://localhost:${port} (db: ${dbPath})`);
});
