import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  const db = getDb();
  const config = db.prepare("SELECT * FROM competition_config WHERE id = 1").get();
  const inventory = db
    .prepare("SELECT item_code, quantity FROM user_inventory WHERE user_id = ?")
    .all(Number(user.id));
  const territories = db
    .prepare("SELECT id, name, sector, bonus_points, color FROM territories WHERE owner_user_id = ?")
    .all(Number(user.id));

  return NextResponse.json({ user, config, inventory, territories });
}
