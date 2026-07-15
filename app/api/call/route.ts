import { NextResponse } from "next/server";
import { callLead } from "@/lib/actions";

export async function POST(req: Request) {
  const { leadId } = (await req.json()) as { leadId: string };
  try {
    const result = await callLead(leadId);
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e) }, { status: 500 });
  }
}
