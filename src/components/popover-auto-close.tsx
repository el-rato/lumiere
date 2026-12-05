"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Native popovers stay open across client-side navigation; close this one when the page changes. */
export function PopoverAutoClose({ id }: { id: string }) {
  const pathname = usePathname();
  useEffect(() => {
    const el = document.getElementById(id);
    if (el?.matches(":popover-open")) el.hidePopover();
  }, [pathname, id]);
  return null;
}
