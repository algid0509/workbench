import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { currentUser } from "../../_lib/auth";

const maxFileSize = 25 * 1024 * 1024;
const attachmentsDir = () => process.env.ATTACHMENTS_DIR || "/data/attachments";

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "未登录" }, { status: 401 });

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return Response.json({ error: "请选择文件" }, { status: 400 });
  if (file.size > maxFileSize) return Response.json({ error: "文件不能超过 25MB" }, { status: 413 });

  const originalName = file.name.replace(/[^\p{L}\p{N}._-]+/gu, "_").slice(0, 120) || "附件";
  const extension = originalName.includes(".") ? originalName.slice(originalName.lastIndexOf(".")) : "";
  const id = randomUUID();
  const storedName = `${id}${extension}`;
  await mkdir(attachmentsDir(), { recursive: true });
  await writeFile(`${attachmentsDir()}/${storedName}`, Buffer.from(await file.arrayBuffer()));

  return Response.json({ attachment: { id, kind: "file", name: originalName, size: file.size, type: file.type || "application/octet-stream", url: `/api/workbench/files/${id}` } });
}
