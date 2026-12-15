import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";

export async function GET() {
  ensureSeeded();
  const db = getDb();
  const config = db
    .prepare("SELECT active_phase, is_paused FROM competition_config WHERE id = 1")
    .get() as { active_phase: number; is_paused: number } | undefined;

  return NextResponse.json({
    active_phase: config?.active_phase ?? 0,
    is_paused: config?.is_paused ?? 0,
  });
}
