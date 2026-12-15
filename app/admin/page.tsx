"use client";
import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { authentication } from "@/cms/firebase";
import { authorize } from "./login";
import Studio from "./studio";
export default function Admin() {
  const [owner, setOwner] = useState<{ email: string; year: number }>();
  useEffect(() => {
    const auth = authentication();
    let timer: number | undefined,
      active = true;
    const stop = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setOwner(undefined);
        location.replace("/admin/login");
        return;
      }
      try {
        const expires = await authorize(user);
        if (!active || auth.currentUser !== user) return;
        setOwner({ email: user.email || "", year: new Date().getFullYear() });
        timer = window.setTimeout(
          () => void signOut(auth),
          expires - Date.now(),
        );
      } catch {
        if (active) await signOut(auth);
      }
    });
    return () => {
      active = false;
      stop();
      clearTimeout(timer);
    };
  }, []);
  return owner ? (
    <Studio {...owner} />
  ) : (
    <main className="access">Checking access…</main>
  );
}
