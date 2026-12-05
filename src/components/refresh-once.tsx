"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Re-fetches the page's server data once, a moment after it loads. Used when
 * the server started a background lookup (e.g. outside scores) so its result
 * shows up without the visitor reloading.
 */
export function RefreshOnce({ after = 3000 }: { after?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setTimeout(() => router.refresh(), after);
    return () => clearTimeout(t);
  }, [router, after]);
  return null;
}
