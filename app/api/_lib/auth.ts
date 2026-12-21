import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { ensureSchema, getPool } from "../../../db/postgres";

const sessionCookie = "jmx_session";

function hashToken(token: string) { return createHash("sha256").update(token).digest("hex"); }
function hashPassword(password: string, salt = randomBytes(16).toString("hex")) { return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`; }
function verifyPassword(password: string, stored: string) { const [salt, hash] = stored.split(":"); if (!salt || !hash) return false; const actual = scryptSync(password, salt, 64); const expected = Buffer.from(hash, "hex"); return actual.length === expected.length && timingSafeEqual(actual, expected); }

export async function apiUser(request: Request) {
  const expectedKey = process.env.WORKBENCH_API_KEY?.trim();
  const authorization = request.headers.get("authorization") || "";
  const suppliedKey = authorization.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  if (!expectedKey || !suppliedKey) return null;
  const expectedHash = Buffer.from(hashToken(expectedKey), "utf8");
  const suppliedHash = Buffer.from(hashToken(suppliedKey), "utf8");
  if (expectedHash.length !== suppliedHash.length || !timingSafeEqual(expectedHash, suppliedHash)) return null;
  await bootstrapUser();
  const configuredEmail = process.env.WORKBENCH_EMAIL?.trim().toLowerCase();
  const result = await getPool().query(
    configuredEmail
      ? "SELECT id, email FROM workbench_users WHERE email = $1 LIMIT 1"
      : "SELECT id, email FROM workbench_users ORDER BY id LIMIT 1",
    configuredEmail ? [configuredEmail] : [],
  );
  return result.rows[0] || null;
}

export async function bootstrapUser() {
  await ensureSchema();
  const result = await getPool().query("SELECT id FROM workbench_users LIMIT 1");
  if (result.rowCount) return;
  const email = process.env.WORKBENCH_EMAIL?.trim().toLowerCase();
  const password = process.env.WORKBENCH_PASSWORD;
  if (!email || !password) throw new Error("WORKBENCH_EMAIL and WORKBENCH_PASSWORD are required");
  await getPool().query("INSERT INTO workbench_users (email, password_hash) VALUES ($1, $2)", [email, hashPassword(password)]);
}

export async function login(email: string, password: string) {
  await bootstrapUser();
  const result = await getPool().query("SELECT id, email, password_hash FROM workbench_users WHERE email = $1", [email.trim().toLowerCase()]);
  const user = result.rows[0];
  if (!user || !verifyPassword(password, user.password_hash)) return null;
  const token = randomBytes(32).toString("hex");
  await getPool().query("INSERT INTO workbench_sessions (token_hash, user_id, expires_at) VALUES ($1, $2, NOW() + INTERVAL '30 days')", [hashToken(token), user.id]);
  const cookieStore = await cookies();
  cookieStore.set(sessionCookie, token, { httpOnly: true, sameSite: "lax", secure: process.env.COOKIE_SECURE === "true", path: "/", maxAge: 60 * 60 * 24 * 30 });
  return { id: user.id, email: user.email };
}

export async function currentUser() {
  await ensureSchema();
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token) return null;
  const result = await getPool().query("SELECT u.id, u.email FROM workbench_sessions s JOIN workbench_users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > NOW()", [hashToken(token)]);
  return result.rows[0] || null;
}

export async function logout() {
  const cookieStore = await cookies();
  const token = cookieStore.get(sessionCookie)?.value;
  if (token) { await ensureSchema(); await getPool().query("DELETE FROM workbench_sessions WHERE token_hash = $1", [hashToken(token)]); }
  cookieStore.set(sessionCookie, "", { httpOnly: true, sameSite: "lax", secure: process.env.COOKIE_SECURE === "true", path: "/", maxAge: 0 });
}
