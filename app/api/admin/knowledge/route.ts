import { NextResponse, type NextRequest } from "next/server";
import { connectDB } from "@/lib/db";
import { forbidden, getSessionFromRequest, unauthorized } from "@/lib/auth";
import KnowledgeDoc from "@/models/KnowledgeDoc";
import { knowledgeSchema } from "@/lib/agent/knowledge-schema";


function admin(req: NextRequest) {
  const s = getSessionFromRequest(req);
  if (!s) return { error: unauthorized() };
  if (s.role !== "admin") return { error: forbidden() };
  return { session: s };
}

export async function GET(req: NextRequest) {
  const a = admin(req);
  if (a.error) return a.error;
  await connectDB();
  const docs = await KnowledgeDoc.find().sort({ category: 1, title: 1 }).lean();
  return NextResponse.json({ docs: JSON.parse(JSON.stringify(docs)) });
}

export async function POST(req: NextRequest) {
  const a = admin(req);
  if (a.error) return a.error;
  const parsed = knowledgeSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Please check the form." },
      { status: 400 }
    );
  }
  try {
    await connectDB();
    const doc = await KnowledgeDoc.create(parsed.data);
    return NextResponse.json({ doc: JSON.parse(JSON.stringify(doc)) }, { status: 201 });
  } catch (err) {
    console.error("[admin/knowledge:POST]", err);
    return NextResponse.json({ error: "Couldn't save that document." }, { status: 500 });
  }
}
