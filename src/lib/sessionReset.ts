"use client";

const TEMP_SESSION_KEYS = [
  "pw_level_unlocked",
  "pw_active_session_id",
  "pw_player_name",
  "pw_selected_avatar",
  "pw_current_level",
  "pw_current_challenge",
  "pw_game_completed",
];

/**
 * Centralized session reset: clears all temporary client-side game/session state
 * and logs out the active server session cookie without deleting permanent admin
 * credentials, game settings, question banks, or historical results.
 */
export async function resetGameSession(): Promise<void> {
  if (typeof window !== "undefined") {
    for (const key of TEMP_SESSION_KEYS) {
      try {
        sessionStorage.removeItem(key);
        localStorage.removeItem(key);
      } catch {
        // Ignore storage errors in restricted environments
      }
    }
  }

  try {
    await fetch("/api/auth/logout", {
      method: "POST",
      cache: "no-store",
    });
  } catch {
    // Ignore network errors during logout
  }
}
