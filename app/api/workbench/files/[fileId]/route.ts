import { readdir, readFile } from "node:fs/promises";
import { currentUser } from "../../../_lib/auth";

const attachmentsDir = () => process.env.ATTACHMENTS_DIR || "/data/attachments";

export async function GET(_request: Request, { params }: { params: Promise<{ fileId: string }> }) {
  const user = await currentUser();
  if (!user) return new Response("未登录", { status: 401 });

  const { fileId } = await params;
  if (!/^[a-f0-9-]{36}$/i.test(fileId)) return new Response("附件不存在", { status: 404 });
  const fileName = (await readdir(attachmentsDir())).find((name) => name.startsWith(`${fileId}.`) || name === fileId);
  if (!fileName) return new Response("附件不存在", { status: 404 });
  const content = await readFile(`${attachmentsDir()}/${fileName}`);
  return new Response(content, { headers: { "Content-Type": "application/octet-stream", "Content-Disposition": `attachment; filename="${encodeURIComponent(fileName.slice(fileId.length + 1))}"`, "Cache-Control": "private, max-age=3600" } });
}
