/** The only top-level destinations. Keep it to these five (see SPEC.md "Navigation and UX"). */
export const NAV_ITEMS = [
  { href: "/", label: "Home" },
  { href: "/discover", label: "Discover" },
  { href: "/rankings", label: "Rankings" },
  { href: "/my-list", label: "My List" },
] as const;

/** Profile is the fifth destination: in the avatar spot on desktop, a tab on mobile. */
export const PROFILE_HREF = "/me";

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
