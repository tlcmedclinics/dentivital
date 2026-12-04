import { NextResponse, type NextRequest } from "next/server";
import { connectDB } from "@/lib/db";
import { forbidden, getSessionFromRequest, unauthorized } from "@/lib/auth";
import KnowledgeDoc from "@/models/KnowledgeDoc";
import { knowledgeSchema } from "@/lib/agent/knowledge-schema";

type Params = { params: Promise<{ id: string }> };

function guard(req: NextRequest) {
  const s = getSessionFromRequest(req);
  if (!s) return unauthorized();
  if (s.role !== "admin") return forbidden();
  return null;
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const denied = guard(req);
  if (denied) return denied;
  const { id } = await params;

  const parsed = knowledgeSchema.partial().safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Please check the form." },
      { status: 400 }
    );
  }
  try {
    await connectDB();
    const doc = await KnowledgeDoc.findByIdAndUpdate(id, parsed.data, { new: true })
      .lean()
      .catch(() => null);
    if (!doc) return NextResponse.json({ error: "Document not found." }, { status: 404 });
    return NextResponse.json({ doc: JSON.parse(JSON.stringify(doc)) });
  } catch (err) {
    console.error("[admin/knowledge:PATCH]", err);
    return NextResponse.json({ error: "Couldn't update that document." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: Params) {
  const denied = guard(req);
  if (denied) return denied;
  const { id } = await params;
  try {
    await connectDB();
    await KnowledgeDoc.findByIdAndDelete(id).catch(() => null);
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[admin/knowledge:DELETE]", err);
    return NextResponse.json({ error: "Couldn't delete that document." }, { status: 500 });
  }
}
