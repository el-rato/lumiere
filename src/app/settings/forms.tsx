"use client";

import { useActionState, useState, type ReactNode } from "react";
import type { Region } from "@/lib/regions";
import { changeEmail, deleteAccount, setPassword, updatePreferences, updateProfile, type FormState } from "./actions";

export const field = "min-h-11 w-full rounded-xl border border-line bg-bg px-3 text-text";
const submit =
  "flex min-h-11 items-center justify-center rounded-full bg-accent px-5 font-semibold text-accent-ink transition active:scale-95 disabled:opacity-60";

function Result({ state }: { state: FormState }) {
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

function Footer({ pending, label, state }: { pending: boolean; label: string; state: FormState }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button disabled={pending} className={submit}>
        {pending ? "Saving…" : label}
      </button>
      <Result state={state} />
    </div>
  );
}

function Field({ id, label, help, children }: { id: string; label: string; help?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {children}
      {help && (
        <p id={`${id}-help`} className="text-sm text-muted">
          {help}
        </p>
      )}
    </div>
  );
}

export function ProfileForm({ username, bio }: { username: string; bio: string | null }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateProfile, {});
  const [name, setName] = useState(username);
  const [text, setText] = useState(bio ?? "");
  return (
    <form action={action} className="flex flex-col gap-5">
      <Field id="username" label="Username" help={<>Your profile lives at /u/{name || "your-name"}. Old links to it stop working.</>}>
        <input
          id="username"
          name="username"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          minLength={3}
          maxLength={20}
          pattern="[A-Za-z0-9_]{3,20}"
          autoComplete="username"
          aria-describedby="username-help"
          className={field}
        />
      </Field>
      <Field id="bio" label="Bio" help={`${text.length}/200 · A line or two about what you like to watch.`}>
        <textarea
          id="bio"
          name="bio"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={200}
          rows={3}
          aria-describedby="bio-help"
          className={`${field} resize-y py-2.5`}
        />
      </Field>
      <Footer pending={pending} label="Save profile" state={state} />
    </form>
  );
}

export function EmailForm({ email }: { email: string | null }) {
  const [state, action, pending] = useActionState<FormState, FormData>(changeEmail, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        Current email: <span className="font-semibold text-text">{email ?? "none"}</span>
      </p>
      <Field id="new-email" label="New email" help="We'll send a confirmation link. The change happens once you open it.">
        <input
          id="new-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          aria-describedby="new-email-help"
          className={field}
        />
      </Field>
      <Footer pending={pending} label="Change email" state={state} />
    </form>
  );
}

export function PasswordForm({ hasPassword }: { hasPassword: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(setPassword, {});
  const [show, setShow] = useState(false);
  return (
    <form action={action} className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        {hasPassword
          ? "You can sign in with your email and password, as well as Google or an email link."
          : "Optional. Set one to also sign in with your email and a password. Google and email links keep working."}
      </p>
      <Field id="password" label={hasPassword ? "New password" : "Password"} help="At least 8 characters.">
        <input
          id="password"
          name="password"
          type={show ? "text" : "password"}
          required
          minLength={8}
          maxLength={72}
          autoComplete="new-password"
          aria-describedby="password-help"
          className={field}
        />
      </Field>
      <Field id="confirm" label="Type it again">
        <input
          id="confirm"
          name="confirm"
          type={show ? "text" : "password"}
          required
          minLength={8}
          maxLength={72}
          autoComplete="new-password"
          className={field}
        />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="size-4 accent-[var(--color-accent)]" />
        Show password
      </label>
      <Footer pending={pending} label={hasPassword ? "Change password" : "Set password"} state={state} />
    </form>
  );
}

export function PreferencesForm({
  visibility,
  region,
  autoPlan,
  regions,
}: {
  visibility: "public" | "unlisted" | "private";
  region: string;
  autoPlan: boolean;
  regions: { value: Region; label: string }[];
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(updatePreferences, {});
  return (
    <form action={action} className="flex flex-col gap-6">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold">Who can see your profile and list</legend>
        {(
          [
            ["public", "Everyone", "Anyone with the link can see your profile, stats and list."],
            ["private", "Only me", "Others see your name and picture, nothing else."],
          ] as const
        ).map(([value, label, help]) => (
          <label
            key={value}
            className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-bg p-3 has-checked:border-accent"
          >
            <input
              type="radio"
              name="visibility"
              value={value}
              defaultChecked={visibility === value || (value === "public" && visibility === "unlisted")}
              className="mt-1 size-4 accent-[var(--color-accent)]"
            />
            <span className="flex flex-col">
              <span className="font-semibold">{label}</span>
              <span className="text-sm text-muted">{help}</span>
            </span>
          </label>
        ))}
      </fieldset>

      <Field id="region" label="Your country" help="Used for where-to-watch: which services have each title.">
        <select id="region" name="region" defaultValue={region} aria-describedby="region-help" className={field}>
          {regions.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
      </Field>

      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" name="autoPlan" defaultChecked={autoPlan} className="mt-1 size-4 accent-[var(--color-accent)]" />
        <span className="flex flex-col">
          <span className="font-semibold">Add to Plan to Watch when I save to a watchlist</span>
          <span className="text-sm text-muted">Only for titles that aren&apos;t on your list yet.</span>
        </span>
      </label>

      <Footer pending={pending} label="Save preferences" state={state} />
    </form>
  );
}

/** Delete the account for good. Typing the username makes it hard to do by accident. */
export function DeleteAccountForm({ username }: { username: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(deleteAccount, {});
  const [typed, setTyped] = useState("");
  const matches = typed.trim().toLowerCase() === username.toLowerCase();
  return (
    <form action={action} className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        This removes your profile, list, scores, notes, watchlists, reviews and pictures right away. It can&apos;t be
        undone. Download your data first if you want a copy.
      </p>
      <Field id="confirm-delete" label={`Type your username, ${username}, to confirm`}>
        <input
          id="confirm-delete"
          name="confirm"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          className={field}
        />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <button
          disabled={pending || !matches}
          className="flex min-h-11 items-center justify-center rounded-xl border border-accent px-5 font-bold text-accent transition active:scale-95 disabled:opacity-50"
        >
          {pending ? "Deleting…" : "Delete my account"}
        </button>
        <Result state={state} />
      </div>
    </form>
  );
}
