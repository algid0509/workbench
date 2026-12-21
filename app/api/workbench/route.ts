import { currentUser } from "../_lib/auth";
import { ensureSchema, getPool } from "../../../db/postgres";

export async function GET() {
  const user = await currentUser();
  if (!user) return Response.json({ error: "未登录" }, { status: 401 });
  const result = await getPool().query("SELECT payload FROM workbench_state WHERE user_id = $1", [user.id]);
  return Response.json({ state: result.rows[0]?.payload || null, user: { email: user.email } }, { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } });
}

export async function PUT(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "未登录" }, { status: 401 });
  const payload = await request.json();
  await ensureSchema();
  await getPool().query("INSERT INTO workbench_state (user_id, payload) VALUES ($1, $2) ON CONFLICT (user_id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()", [user.id, JSON.stringify(payload)]);
  return Response.json({ ok: true });
}
