"use client";

import { useEffect, useState } from "react";
import { ShoppingBag, Coins, Zap, Shield, Lightbulb, Sparkles } from "lucide-react";

interface ShopItem {
  id: number;
  code: string;
  name: string;
  description: string;
  cost_coins: number;
  max_uses_per_phase: number;
}

export default function ShopPage() {
  const [items, setItems] = useState<ShopItem[]>([]);
  const [coins, setCoins] = useState(0);
  const [msg, setMsg] = useState("");

  async function loadShop() {
    const res = await fetch("/api/shop");
    const d = await res.json();
    setItems(d.items || []);
    setCoins(d.userCoins || 0);
  }

  useEffect(() => {
    loadShop();
  }, []);

  async function buy(code: string) {
    setMsg("");
    const res = await fetch("/api/shop", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemCode: code }),
    });
    const d = await res.json();
    if (res.ok) {
      setMsg(d.message);
      setCoins(d.coins);
    } else {
      setMsg(d.error || "Purchase failed");
    }
  }

  const icons: Record<string, typeof Zap> = {
    strike: Zap,
    shield: Shield,
    hint: Lightbulb,
    double_xp: Sparkles,
  };

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-purple-500/30 bg-[#0b1124] p-6">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2">
            <ShoppingBag className="h-6 w-6 text-purple-400" /> Tactical Shop
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Powers add strategic depth without unfairly altering exam answers.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2 font-mono text-lg font-bold text-amber-300">
          <Coins className="h-5 w-5" /> {coins} Coins
        </div>
      </div>

      {msg && (
        <div className="rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-3 text-sm text-cyan-200">{msg}</div>
      )}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((it) => {
          const Icon = icons[it.code] || Zap;
          return (
            <div key={it.id} className="rounded-2xl border border-slate-800 bg-[#0b1124] p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="h-11 w-11 rounded-xl bg-purple-500/20 text-purple-400 flex items-center justify-center">
                  <Icon className="h-6 w-6" />
                </div>
                <h2 className="text-lg font-bold text-white">{it.name}</h2>
                <p className="text-xs text-slate-400 leading-relaxed">{it.description}</p>
              </div>
              <div className="pt-2 space-y-2">
                <div className="flex justify-between text-xs text-slate-400">
                  <span>Max/Phase: {it.max_uses_per_phase}</span>
                  <span className="font-mono font-bold text-amber-400">{it.cost_coins} Coins</span>
                </div>
                <button
                  onClick={() => buy(it.code)}
                  className="w-full rounded-xl bg-gradient-to-r from-purple-600 to-cyan-500 py-2.5 text-sm font-bold text-white hover:opacity-90"
                >
                  Acquire Power
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
