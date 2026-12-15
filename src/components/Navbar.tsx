"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { Swords, LogOut, Volume2, VolumeX, Coins, Home, Maximize, Minimize, Layers } from "lucide-react";

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<{ name: string; role: string; coins: number; commander_id: string } | null>(null);
  const [soundOn, setSoundOn] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  async function toggleFullscreen() {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen().catch(() => {});
    } else {
      await document.exitFullscreen().catch(() => {});
    }
  }

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.user) setUser(d.user);
        else setUser(null);
      })
      .catch(() => setUser(null));
  }, [pathname]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    router.push("/");
  }

  if (isFullscreen) return null;

  if (isFullscreen) return null;

  return (
    <header className="sticky top-0 z-50 border-b border-cyan-500/20 bg-[#050814]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2.5">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-500 to-purple-600 shadow-lg shadow-cyan-500/30">
            <Swords className="h-4 w-4 text-white" />
          </div>
          <span className="text-base font-black tracking-wider bg-gradient-to-r from-cyan-400 via-purple-400 to-amber-400 bg-clip-text text-transparent">
            PROMPT WAR
          </span>
        </Link>

        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            className="flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1 text-xs font-bold text-cyan-300 hover:bg-cyan-500/20 transition"
          >
            <Home className="h-3.5 w-3.5" /> Home
          </Link>
          <button
            onClick={async () => {
              sessionStorage.removeItem("pw_level_unlocked");
              if (user?.role === "admin") {
                await fetch("/api/admin", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ action: "set_active_phase", phase: 0 }),
                });
              }
              window.location.href = "/?select=1";
            }}
            className="flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/15 px-3 py-1 text-xs font-bold text-red-300 hover:bg-red-500/25 transition"
          >
            <Layers className="h-3.5 w-3.5" /> Select Level
          </button>
          <button
            onClick={toggleFullscreen}
            title={isFullscreen ? "Exit Full Screen" : "Full Screen"}
            className="flex items-center gap-1 rounded-lg border border-purple-500/40 bg-purple-500/10 px-2.5 py-1 text-xs font-bold text-purple-300 hover:bg-purple-500/20 transition"
          >
            {isFullscreen ? <Minimize className="h-3.5 w-3.5" /> : <Maximize className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{isFullscreen ? "Exit Full" : "Full Screen"}</span>
          </button>
          <button
            onClick={() => setSoundOn(!soundOn)}
            title="Toggle Sound"
            className="rounded-lg border border-slate-800 bg-slate-900/80 p-1.5 text-slate-400 hover:text-cyan-400 transition"
          >
            {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          {user ? (
            <>
              <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-bold text-amber-300">
                <span className="font-mono">{user.commander_id}</span>
                <span className="flex items-center gap-1 text-amber-400">
                  <Coins className="h-3.5 w-3.5" /> {user.coins}
                </span>
              </div>
              <button
                onClick={handleLogout}
                className="rounded-lg border border-slate-800 bg-slate-900 p-1.5 text-slate-400 hover:text-red-400 transition"
                title="Exit Game"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <Link
              href="/admin/login"
              className="rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-1 text-xs font-semibold text-slate-400 hover:text-red-400 transition"
            >
              Admin
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
