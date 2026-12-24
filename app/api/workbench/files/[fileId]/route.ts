import { readdir, readFile } from "node:fs/promises";
import { currentUser } from "../../../_lib/auth";

const attachmentsDir = () => process.env.ATTACHMENTS_DIR || "/data/attachments";

export async function GET(_request: Request, { params }: { params: Promise<{ fileId: string }> }) {
  const user = await currentUser();
  if (!user) return new Response("未登录", { status: 401 });

  const { fileId } = await params;
  if (!/^[a-f0-9-]{36}$/i.test(fileId)) return new Response("附件不存在", { status: 404 });
  const storedName = (await readdir(attachmentsDir())).find((name) => name.startsWith(`${fileId}__`) || name.startsWith(`${fileId}.`) || name === fileId);
  if (!storedName) return new Response("附件不存在", { status: 404 });
  const requestedName = new URL(_request.url).searchParams.get("filename")?.replace(/[\\/]/g, "_").slice(0, 120);
  const originalName = requestedName || (storedName.startsWith(`${fileId}__`) ? storedName.slice(`${fileId}__`.length) : storedName.startsWith(`${fileId}.`) ? storedName.slice(fileId.length + 1) : "附件");
  const content = await readFile(`${attachmentsDir()}/${storedName}`);
  return new Response(content, { headers: { "Content-Type": "application/octet-stream", "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(originalName)}`, "Cache-Control": "private, max-age=3600" } });
}
