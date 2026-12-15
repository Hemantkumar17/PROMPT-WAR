"use client";

import { useEffect, useRef, useState } from "react";
import { resetGameSession } from "@/lib/sessionReset";

/**
 * Runs a single 20-second countdown when `isCompleted` becomes true,
 * then resets the game session and navigates to `/` (Admin Login) exactly once.
 * Clears all timers on unmount or dependency change.
 */
export function useResultRedirect(isCompleted: boolean, durationSec = 20): number {
  const [countdown, setCountdown] = useState(durationSec);
  const redirectedRef = useRef(false);

  useEffect(() => {
    if (!isCompleted) {
      setCountdown(durationSec);
      redirectedRef.current = false;
      return;
    }

    setCountdown(durationSec);
    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          if (!redirectedRef.current) {
            redirectedRef.current = true;
            (async () => {
              if (typeof document !== "undefined" && document.fullscreenElement) {
                await document.exitFullscreen().catch(() => {});
              }
              await resetGameSession();
              window.location.assign("/");
            })();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      clearInterval(interval);
    };
  }, [isCompleted, durationSec]);

  return countdown;
}
