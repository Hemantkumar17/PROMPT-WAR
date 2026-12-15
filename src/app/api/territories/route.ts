import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";

export async function GET() {
  ensureSeeded();
  const db = getDb();
  const territories = db
    .prepare(
      `SELECT t.*, u.name as owner_name, u.commander_id as owner_commander_id
       FROM territories t
       LEFT JOIN users u ON t.owner_user_id = u.id`
    )
    .all();
  return NextResponse.json({ territories });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { territoryId } = await req.json();
  const db = getDb();

  const territory = db.prepare("SELECT * FROM territories WHERE id = ?").get(territoryId) as
    | { id: number; name: string; bonus_points: number; energy_cost: number; owner_user_id: number | null }
    | undefined;

  if (!territory) {
    return NextResponse.json({ error: "Territory not found." }, { status: 404 });
  }

  if (territory.owner_user_id === Number(user.id)) {
    return NextResponse.json({ error: "You already control this territory." }, { status: 400 });
  }

  if (Number(user.coins) < territory.energy_cost) {
    return NextResponse.json(
      { error: `Need ${territory.energy_cost} coins/energy to capture ${territory.name}.` },
      { status: 400 }
    );
  }

  db.prepare("UPDATE users SET coins = coins - ?, total_points = total_points + ?, xp = xp + 25 WHERE id = ?").run(
    territory.energy_cost,
    territory.bonus_points,
    Number(user.id)
  );
  db.prepare("UPDATE territories SET owner_user_id = ?, captured_at = datetime('now') WHERE id = ?").run(
    Number(user.id),
    territory.id
  );

  return NextResponse.json({
    success: true,
    message: `Captured ${territory.name}! +${territory.bonus_points} Bonus Points`,
  });
}
