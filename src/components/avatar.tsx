import Image from "next/image";

/** A stable hue per username, so people without a picture still look different. */
export function nameHue(name: string) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

/** Round profile picture, or the first letter on a colour picked from the name. */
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
  const hue = nameHue(name);
  return (
    <span
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full font-extrabold text-white ${className}`}
      style={
        url
          ? undefined
          : { backgroundImage: `linear-gradient(135deg, hsl(${hue} 22% 38%), hsl(${(hue + 50) % 360} 18% 20%))` }
      }
    >
      {url ? (
        <Image src={url} alt="" fill sizes={sizes} className="object-cover" referrerPolicy="no-referrer" />
      ) : (
        <span aria-hidden="true">{(name[0] ?? "?").toUpperCase()}</span>
      )}
    </span>
  );
}
