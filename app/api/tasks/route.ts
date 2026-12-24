import { apiUser } from "../_lib/auth";
import { ensureSchema, getPool } from "../../../db/postgres";

type Repeat = "不重复" | "每天" | "每周" | "每月";
type Priority = "高" | "中" | "低";
type Task = { id: number; title: string; project: string; special: string; dueDate: string; priority: Priority; repeat: Repeat; done: boolean; minutesToday: number; timeLog: Record<string, number>; attachments: unknown[] };
type WorkspaceState = { version: 2; tasks: Task[]; ideas: unknown[]; projects: string[]; specials: Record<string, string[]> };

const repeats: Repeat[] = ["不重复", "每天", "每周", "每月"];
const priorities: Priority[] = ["高", "中", "低"];
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const defaultProjects = ["工作 - 安全", "工作 - 易用性", "工作 - 其他", "个人 - wcard", "个人 - okta", "个人 - 其他"];

function validDate(value: string) {
  if (!datePattern.test(value)) return false;
  const date = new Date(`${value}T12:00:00`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function error(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

export async function POST(request: Request) {
  const user = await apiUser(request);
  if (!user) return error("无效的 API Key", 401);

  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; } catch { return error("请求体必须是 JSON"); }

  const title = typeof body.title === "string" ? body.title.trim() : "";
  const project = typeof body.project === "string" ? body.project.trim() : "";
  const special = typeof body.special === "string" ? body.special.trim() : "";
  const dueDate = typeof body.dueDate === "string" ? body.dueDate.trim() : "";
  const priority = (body.priority || "中") as Priority;
  const repeat = (body.repeat || "不重复") as Repeat;
  const minutesToday = body.minutesToday === undefined ? 0 : Number(body.minutesToday);

  if (!title) return error("title 必填");
  if (!project) return error("project 必填");
  if (!special) return error("special 必填");
  if (!validDate(dueDate)) return error("dueDate 必须是 YYYY-MM-DD 格式的有效日期");
  if (!priorities.includes(priority)) return error(`priority 必须是：${priorities.join("、")}`);
  if (!repeats.includes(repeat)) return error(`repeat 必须是：${repeats.join("、")}`);
  if (!Number.isFinite(minutesToday) || minutesToday < 0) return error("minutesToday 必须是大于等于 0 的数字");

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
    const projectNames = new Set([...(state.projects || []), ...(state.tasks || []).map((task) => task.project)]);
    if (!projectNames.has(project)) { await client.query("ROLLBACK"); return error(`项目不存在：${project}`, 400); }
    const specialNames = state.specials?.[project] || ["待命名专项"];
    if (!specialNames.includes(special)) { await client.query("ROLLBACK"); return error(`专项不存在：${project} / ${special}`, 400); }
    const task: Task = { id: Date.now(), title, project, special, dueDate, priority, repeat, done: false, minutesToday, timeLog: minutesToday ? { [dueDate]: minutesToday } : {}, attachments: [] };
    const nextState = { ...state, version: 2 as const, tasks: [task, ...(state.tasks || [])] };
    await client.query("INSERT INTO workbench_state (user_id, payload) VALUES ($1, $2) ON CONFLICT (user_id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()", [user.id, JSON.stringify(nextState)]);
    await client.query("COMMIT");
    return Response.json({ ok: true, task }, { status: 201 });
  } catch (cause) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error("Unable to create task via API", cause);
    return error("创建任务失败", 500);
  } finally {
    client.release();
  }
}
