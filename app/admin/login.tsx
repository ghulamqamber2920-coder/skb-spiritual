"use client";
import {
  browserSessionPersistence,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  type User,
} from "firebase/auth";
import { authentication, database } from "@/cms/firebase";
import { doc, getDocFromServer } from "firebase/firestore";
import Link from "next/link";
import { useState } from "react";
export const reset = (email: string) =>
  sendPasswordResetEmail(authentication(), email);
export async function authorize(user: User) {
  const expires =
    Date.parse((await user.getIdTokenResult()).authTime) + 3600000;
  await getDocFromServer(doc(database(), "skb", "draft"));
  if (expires <= Date.now()) throw Error("Expired");
  return expires;
}
export default function Login() {
  const config =
    !!process.env.NEXT_PUBLIC_FIREBASE_WEB_API_KEY ||
    process.env.NEXT_PUBLIC_SKB_EMULATORS === "1";
  const [email, set] = useState(""),
    [note, say] = useState(""),
    [busy, wait] = useState(false);
  async function submit(password?: string) {
    if (!config || busy) return;
    wait(true);
    let a: ReturnType<typeof authentication> | undefined;
    try {
      a = authentication();
      if (password === undefined) {
        await reset(email);
        say("Check your inbox for reset instructions.");
        return;
      }
      await setPersistence(a, browserSessionPersistence);
      const { user } = await signInWithEmailAndPassword(a, email, password);
      await authorize(user);
      location.replace("/admin");
    } catch {
      if (a) await signOut(a).catch(() => undefined);
      say(
        "Unable to continue. Check your credentials and administrator access.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <main className="access">
      <form
        method="post"
        onSubmit={(e) => {
          e.preventDefault();
          if (!config || busy) return;
          submit(String(new FormData(e.currentTarget).get("password")));
        }}
      >
        <small>SYED KASHIF BUKHARI</small>
        <h1>Administrator sign in</h1>
        {!config && (
          <p className="setup-note" role="status">
            Firebase sign-in is not configured. The site owner can run{" "}
            <code>npm run admin:check</code> from the project folder and follow
            ADMIN.md.
          </p>
        )}
        <fieldset disabled={!config || busy}>
          <label>
            Email
            <input
              required
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <label>
            Password
            <input
              required
              name="password"
              type="password"
              autoComplete="current-password"
            />
          </label>
          <button disabled={busy}>Sign in</button>
          <button
            type="button"
            disabled={busy || !email}
            onClick={() => submit()}
          >
            Reset password
          </button>
        </fieldset>
        {note && <p role="status">{note}</p>}
        <Link href="/">← Return to website</Link>
      </form>
    </main>
  );
}
