import { apiUser } from "../_lib/auth";
import { ensureSchema, getPool } from "../../../db/postgres";

type WorkspaceState = {
  version: 2;
  tasks: unknown[];
  ideas: unknown[];
  projects: string[];
  specials: Record<string, string[]>;
};

const defaultProjects = ["工作 - 安全", "工作 - 易用性", "工作 - 其他", "个人 - wcard", "个人 - okta", "个人 - 其他"];

function error(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

export async function POST(request: Request) {
  const user = await apiUser(request);
  if (!user) return error("无效的 API Key", 401);

  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; } catch { return error("请求体必须是 JSON"); }

  const project = typeof body.project === "string" ? body.project.trim() : "";
  const special = typeof body.special === "string" ? body.special.trim() : "";
  if (!project) return error("project 必填");
  if (!special) return error("special 必填");

  await ensureSchema();
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await client.query("SELECT payload FROM workbench_state WHERE user_id = $1 FOR UPDATE", [user.id]);
    const state = (result.rows[0]?.payload || {
      version: 2,
      tasks: [],
      ideas: [],
      projects: defaultProjects,
      specials: Object.fromEntries(defaultProjects.map((name) => [name, ["待命名专项"]])),
    }) as WorkspaceState;

    if (!(state.projects || []).includes(project)) {
      await client.query("ROLLBACK");
      return error(`项目不存在：${project}`);
    }

    const currentSpecials = state.specials?.[project] || ["待命名专项"];
    if (currentSpecials.includes(special)) {
      await client.query("ROLLBACK");
      return error(`专项已存在：${project} / ${special}`, 409);
    }

    const nextState: WorkspaceState = {
      ...state,
      version: 2,
      specials: { ...(state.specials || {}), [project]: [...currentSpecials, special] },
    };
    await client.query("INSERT INTO workbench_state (user_id, payload) VALUES ($1, $2) ON CONFLICT (user_id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()", [user.id, JSON.stringify(nextState)]);
    await client.query("COMMIT");
    return Response.json({ ok: true, project, special }, { status: 201 });
  } catch (cause) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error("Unable to create special via API", cause);
    return error("创建专项失败", 500);
  } finally {
    client.release();
  }
}
