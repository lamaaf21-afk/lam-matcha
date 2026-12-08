import { NextResponse } from "next/server";
import { getCurrentCard } from "@/lib/card";
import { isSupabaseConfigured } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET() {
  const card = isSupabaseConfigured ? await getCurrentCard() : null;
  return NextResponse.json({ stamps: card?.stamps ?? 0, hasCard: Boolean(card) }, { headers: { "Cache-Control": "no-store" } });
}
