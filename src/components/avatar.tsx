import Image from "next/image";

/** A stable hue per username, so people without a picture still look different. */
export function nameHue(name: string) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

/**
 * Where the soft light falls on a default picture: a little different per person, always from above,
 * so pictures vary without adding colour to the monochrome UI.
 */
function lightSpot(name: string) {
  const angle = (nameHue(name) * Math.PI) / 180;
  return { x: Math.round(50 + 32 * Math.cos(angle)), y: Math.round(22 + 14 * Math.sin(angle)) };
}

/** Round profile picture, or the first letter, lit like a stage, in the site's own greys. */
export function Avatar({
  url,
  name,
  className = "size-10 text-base",
  sizes = "40px",
}: {
  url: string | null;
  name: string;
  className?: string;
  sizes?: string;
}) {
  const spot = lightSpot(name);
  return (
    <span
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full ${className}`}
      style={
        url
          ? undefined
          : {
              backgroundImage: `radial-gradient(130% 130% at ${spot.x}% ${spot.y}%, var(--surface-2), var(--surface) 55%, var(--bg))`,
              boxShadow: "inset 0 0 0 1px var(--line)",
            }
      }
    >
      {url ? (
        <Image src={url} alt="" fill sizes={sizes} className="object-cover" referrerPolicy="no-referrer" />
      ) : (
        <span aria-hidden="true" className="font-display font-bold leading-none text-text/90">
          {(name.match(/[\p{L}\p{N}]/u)?.[0] ?? "?").toUpperCase()}
        </span>
      )}
    </span>
  );
}
