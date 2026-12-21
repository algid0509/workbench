import { login } from "../../_lib/auth";

export async function POST(request: Request) {
  try {
    const body = await request.json() as { email?: string; password?: string };
    if (!body.email || !body.password) return Response.json({ error: "请输入邮箱和密码" }, { status: 400 });
    const user = await login(body.email, body.password);
    if (!user) return Response.json({ error: "邮箱或密码不正确" }, { status: 401 });
    return Response.json({ user });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "登录服务暂不可用" }, { status: 500 });
  }
}
