import { logout } from "../../_lib/auth";

export async function POST() { await logout(); return Response.json({ ok: true }); }
