import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";

export async function GET() {
  ensureSeeded();
  const db = getDb();
  const items = db.prepare("SELECT * FROM tactical_items WHERE enabled = 1").all();
  const user = await getCurrentUser();
  let inventory: unknown[] = [];
  if (user) {
    inventory = db
      .prepare("SELECT item_code, quantity FROM user_inventory WHERE user_id = ?")
      .all(Number(user.id));
  }
  return NextResponse.json({ items, inventory, userCoins: user ? user.coins : 0 });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { itemCode } = await req.json();
  const db = getDb();

  const item = db
    .prepare("SELECT * FROM tactical_items WHERE code = ? AND enabled = 1")
    .get(itemCode) as { code: string; name: string; cost_coins: number; max_uses_per_phase: number } | undefined;

  if (!item) {
    return NextResponse.json({ error: "Item not found or disabled." }, { status: 404 });
  }

  if (Number(user.coins) < item.cost_coins) {
    return NextResponse.json({ error: "Insufficient coins." }, { status: 400 });
  }

  db.prepare("UPDATE users SET coins = coins - ? WHERE id = ?").run(item.cost_coins, Number(user.id));
  db.prepare(
    `INSERT INTO user_inventory (user_id, item_code, quantity) VALUES (?, ?, 1)
     ON CONFLICT(user_id, item_code) DO UPDATE SET quantity = quantity + 1`
  ).run(Number(user.id), item.code);

  db.prepare("INSERT INTO audit_logs (actor_id, action, target_user_id, details) VALUES (?, 'BUY_TACTICAL_ITEM', ?, ?)").run(
    Number(user.id),
    Number(user.id),
    `Purchased ${item.name} for ${item.cost_coins} coins`
  );

  const updated = db.prepare("SELECT coins FROM users WHERE id = ?").get(Number(user.id)) as { coins: number };
  return NextResponse.json({ success: true, coins: updated.coins, message: `Acquired ${item.name}!` });
}
