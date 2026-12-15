"use client";
import { initializeApp, getApps } from "firebase/app";
import { getFirestore, connectFirestoreEmulator } from "firebase/firestore";
import { getAuth, connectAuthEmulator } from "firebase/auth";

export const testing = process.env.NEXT_PUBLIC_SKB_EMULATORS === "1";
function services() {
  if (typeof window === "undefined") throw Error("Browser required");
  if (testing && !["localhost", "127.0.0.1"].includes(location.hostname))
    throw Error("Local tests only");
  const config = testing
    ? { projectId: "demo-skb", apiKey: "demo-key", authDomain: "localhost" }
    : {
        projectId: "skb-spiritual",
        authDomain: "skb-spiritual.firebaseapp.com",
        apiKey: process.env.NEXT_PUBLIC_FIREBASE_WEB_API_KEY,
        appId: "1:935360832433:web:2a1582561f5e9dd97c1390",
      };
  const existing = getApps().find((a) => a.name === "skb-browser");
  const app = existing ?? initializeApp(config, "skb-browser");
  const db = getFirestore(app);
  if (testing && !existing) connectFirestoreEmulator(db, "127.0.0.1", 8080);
  return { app, db };
}
export const database = () => services().db;
export function authentication() {
  const auth = getAuth(services().app);
  if (testing && !auth.emulatorConfig)
    connectAuthEmulator(auth, "http://127.0.0.1:9099");
  return auth;
}
