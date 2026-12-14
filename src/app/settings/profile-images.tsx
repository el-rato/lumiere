"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Avatar, nameHue } from "@/components/avatar";
import { removeProfileImage, setBannerFocus, uploadProfileImage, type FormState } from "./actions";

type Kind = "avatar" | "banner";

/**
 * Shrinks a picture in the browser before upload: avatars become a 512px
 * square, banners at most 2000px wide (very tall pictures are trimmed around
 * the chosen focus). Keeps uploads small and fast.
 */
async function prepare(file: File, kind: Kind, focus: number): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const { width: w, height: h } = bitmap;
  let sx = 0,
    sy = 0,
    sw = w,
    sh = h,
    dw: number,
    dh: number;
  if (kind === "avatar") {
    const side = Math.min(w, h);
    sx = (w - side) / 2;
    sy = (h - side) / 2;
    sw = sh = side;
    dw = dh = Math.min(512, side);
  } else {
    sh = Math.min(h, Math.round(w * 0.8));
    sy = Math.round(((h - sh) * focus) / 100);
    const scale = Math.min(1, 2000 / w);
    dw = Math.round(w * scale);
    dh = Math.round(sh * scale);
  }
  const canvas = document.createElement("canvas");
  canvas.width = dw;
  canvas.height = dh;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, dw, dh);
  bitmap.close();

  for (const quality of [0.86, 0.72, 0.55]) {
    let blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", quality));
    // Browsers without WebP encoding hand back PNG: use JPEG there.
    if (!blob || blob.type !== "image/webp") blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", quality));
    if (blob && blob.size < 2.8 * 1024 * 1024) return blob;
  }
  throw new Error("too big");
}

function Message({ state }: { state: FormState }) {
  if (state.error)
    return (
      <p role="alert" className="text-sm text-accent">
        {state.error}
      </p>
    );
  if (state.ok)
    return (
      <p role="status" className="text-sm text-st-watching">
        {state.ok}
      </p>
    );
  return null;
}

const btn =
  "flex min-h-10 items-center justify-center gap-2 rounded-xl border border-line bg-surface-2 px-4 text-sm font-semibold transition hover:border-muted active:scale-95 disabled:opacity-50";
const primaryBtn =
  "flex min-h-10 items-center justify-center rounded-full bg-accent px-4 text-sm font-semibold text-accent-ink transition active:scale-95 disabled:opacity-50";

export function ProfileImages({
  username,
  avatarUrl,
  bannerUrl,
  bannerFocus,
}: {
  username: string;
  avatarUrl: string | null;
  bannerUrl: string | null;
  bannerFocus: number;
}) {
  const [pending, start] = useTransition();
  const [state, setState] = useState<FormState>({});
  const [draft, setDraft] = useState<{ kind: Kind; file: File; url: string } | null>(null);
  const [focus, setFocus] = useState(bannerFocus);
  const avatarInput = useRef<HTMLInputElement>(null);
  const bannerInput = useRef<HTMLInputElement>(null);

  useEffect(() => () => (draft ? URL.revokeObjectURL(draft.url) : undefined), [draft]);

  function pick(kind: Kind, file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setState({ error: "Choose a picture file." });
    setState({});
    if (kind === "banner") setFocus(50);
    setDraft({ kind, file, url: URL.createObjectURL(file) });
  }

  function save() {
    if (!draft) return;
    start(async () => {
      let blob: Blob;
      try {
        blob = await prepare(draft.file, draft.kind, focus);
      } catch {
        setState({ error: "Couldn't read that picture. Try a JPG or PNG." });
        return;
      }
      const fd = new FormData();
      fd.set("kind", draft.kind);
      fd.set("focus", String(focus));
      fd.set("file", blob, `${draft.kind}.${blob.type === "image/webp" ? "webp" : "jpg"}`);
      const result = await uploadProfileImage(fd);
      setState(result);
      if (!result.error) setDraft(null);
    });
  }

  function remove(kind: Kind) {
    start(async () => setState(await removeProfileImage(kind)));
  }

  function saveFocus() {
    start(async () => setState(await setBannerFocus(focus)));
  }

  const hue = nameHue(username);
  const bannerSrc = draft?.kind === "banner" ? draft.url : bannerUrl;
  const avatarSrc = draft?.kind === "avatar" ? draft.url : avatarUrl;
  const editingBanner = draft?.kind === "banner" || (!draft && bannerUrl);

  return (
    <div className="flex flex-col gap-4">
      {/* Live preview, shaped like the top of the profile page. */}
      <div className="overflow-hidden rounded-3xl border border-line bg-surface">
        <div
          className="relative h-36 sm:h-48"
          style={{
            backgroundImage: `radial-gradient(circle at 20% 20%, hsl(${hue} 70% 45% / .55), transparent 55%), radial-gradient(circle at 85% 70%, hsl(${(hue + 60) % 360} 70% 40% / .5), transparent 50%)`,
          }}
        >
          {bannerSrc && (
            // eslint-disable-next-line @next/next/no-img-element -- local blob: previews
            <img
              src={bannerSrc}
              alt=""
              className="absolute inset-0 size-full object-cover"
              style={{ objectPosition: `50% ${focus}%` }}
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-surface/90 via-transparent to-transparent" />
          <button
            type="button"
            onClick={() => bannerInput.current?.click()}
            disabled={pending}
            className="absolute top-3 right-3 flex min-h-9 items-center gap-2 rounded-xl bg-black/60 px-3 text-sm font-semibold text-white backdrop-blur transition hover:bg-black/75 active:scale-95"
          >
            <CameraIcon />
            {bannerUrl ? "Change banner" : "Add banner"}
          </button>
        </div>
        <div className="-mt-12 flex flex-wrap items-end gap-4 px-5 pb-5">
          <button
            type="button"
            onClick={() => avatarInput.current?.click()}
            disabled={pending}
            aria-label="Change profile picture"
            className="group relative rounded-full"
          >
            {draft?.kind === "avatar" ? (
              // eslint-disable-next-line @next/next/no-img-element -- local blob: previews
              <img src={draft.url} alt="" className="size-24 rounded-full object-cover ring-4 ring-surface" />
            ) : (
              <Avatar url={avatarSrc} name={username} sizes="96px" className="size-24 text-4xl ring-4 ring-surface" />
            )}
            <span className="absolute inset-0 grid place-items-center rounded-full bg-black/55 text-white opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
              <CameraIcon />
            </span>
          </button>
          <div className="flex flex-1 flex-wrap gap-2 pb-1">
            <button type="button" className={btn} onClick={() => avatarInput.current?.click()} disabled={pending}>
              {avatarUrl ? "Change picture" : "Upload picture"}
            </button>
            {avatarUrl && !draft && (
              <button type="button" className={`${btn} text-muted`} onClick={() => remove("avatar")} disabled={pending}>
                Remove picture
              </button>
            )}
            {bannerUrl && !draft && (
              <button type="button" className={`${btn} text-muted`} onClick={() => remove("banner")} disabled={pending}>
                Remove banner
              </button>
            )}
          </div>
        </div>
      </div>

      {editingBanner && (
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Banner position
          <input
            type="range"
            min={0}
            max={100}
            value={focus}
            onChange={(e) => setFocus(Number(e.target.value))}
            disabled={pending}
            className="accent-[var(--color-accent)]"
          />
          <span className="font-normal text-muted">Slide to choose which part of the picture stays in view.</span>
        </label>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {draft ? (
          <>
            <button type="button" className={primaryBtn} onClick={save} disabled={pending}>
              {pending ? "Uploading…" : draft.kind === "avatar" ? "Save picture" : "Save banner"}
            </button>
            <button type="button" className={btn} onClick={() => {
                setDraft(null);
                setFocus(bannerFocus);
              }}
              disabled={pending}
            >
              Cancel
            </button>
          </>
        ) : (
          bannerUrl &&
          focus !== bannerFocus && (
            <button type="button" className={primaryBtn} onClick={saveFocus} disabled={pending}>
              {pending ? "Saving…" : "Save position"}
            </button>
          )
        )}
        <Message state={state} />
      </div>
      <p className="text-sm text-muted">JPG, PNG or WebP. Pictures are resized before they&apos;re uploaded.</p>

      <input
        ref={avatarInput}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          pick("avatar", e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={bannerInput}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          pick("banner", e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}

function CameraIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h1.8l1.2-2h5l1.2 2h1.8A1.5 1.5 0 0 1 17 7.5v7a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 3 14.5v-7Z" strokeLinejoin="round" />
      <circle cx="10" cy="11" r="2.8" />
    </svg>
  );
}
