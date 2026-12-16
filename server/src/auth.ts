import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { Router, type CookieOptions, type RequestHandler } from "express";
import { credentialsSchema, type User } from "@studybuddy/shared";
import type { DB } from "./db";
import { HttpError } from "./errors";

const scryptAsync = promisify(scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export const SESSION_COOKIE = "sb_session";
const SESSION_DAYS = 30;

declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, saltHex, hashHex] = stored.split("$");
  if (scheme !== "scrypt" || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = await scryptAsync(password, Buffer.from(saltHex, "hex"), expected.length);
  return timingSafeEqual(actual, expected);
}

// Only a hash of the session token is stored, so a leaked database can't be used to log in.
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

function cookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1",
    maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
    path: "/",
  };
}

/** Attaches req.userId when the request carries a valid session cookie. */
export function loadSession(db: DB): RequestHandler {
  const find = db.prepare("SELECT user_id FROM sessions WHERE token_hash = ? AND expires_at > ?");
  return (req, _res, next) => {
    const token = req.cookies?.[SESSION_COOKIE];
    if (typeof token === "string" && token) {
      const row = find.get(hashToken(token), Date.now()) as { user_id: string } | undefined;
      if (row) req.userId = row.user_id;
    }
    next();
  };
}

/** Rejects requests without a signed-in user. All data routes sit behind this. */
export const requireAuth: RequestHandler = (req, _res, next) => {
  if (!req.userId) throw new HttpError(401, "Please sign in");
  next();
};

export function authRouter(db: DB): Router {
  const router = Router();

  const startSession = (userId: string) => {
    const token = randomBytes(32).toString("base64url");
    db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(Date.now());
    db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)").run(
      hashToken(token),
      userId,
      Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000
    );
    return token;
  };

  router.post("/register", async (req, res) => {
    const { email, password } = credentialsSchema.parse(req.body);
    if (db.prepare("SELECT 1 FROM users WHERE email = ?").get(email)) {
      throw new HttpError(409, "An account with that email already exists", { email: "Already registered" });
    }
    const user: User = { id: randomUUID(), email };
    db.prepare("INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)").run(
      user.id,
      email,
      await hashPassword(password)
    );
    res.cookie(SESSION_COOKIE, startSession(user.id), cookieOptions());
    res.status(201).json(user);
  });

  router.post("/login", async (req, res) => {
    const parsed = credentialsSchema.safeParse(req.body);
    const row = parsed.success
      ? (db.prepare("SELECT id, email, password_hash FROM users WHERE email = ?").get(parsed.data.email) as
          | { id: string; email: string; password_hash: string }
          | undefined)
      : undefined;
    if (!parsed.success || !row || !(await verifyPassword(parsed.data.password, row.password_hash))) {
      throw new HttpError(401, "Incorrect email or password");
    }
    res.cookie(SESSION_COOKIE, startSession(row.id), cookieOptions());
    res.json({ id: row.id, email: row.email } satisfies User);
  });

  router.post("/logout", (req, res) => {
    const token = req.cookies?.[SESSION_COOKIE];
    if (typeof token === "string") db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
    res.clearCookie(SESSION_COOKIE, { ...cookieOptions(), maxAge: undefined });
    res.status(204).end();
  });

  router.get("/me", requireAuth, (req, res) => {
    const user = db.prepare("SELECT id, email FROM users WHERE id = ?").get(req.userId!) as User | undefined;
    if (!user) throw new HttpError(401, "Please sign in");
    res.json({ id: user.id, email: user.email } satisfies User);
  });

  return router;
}
