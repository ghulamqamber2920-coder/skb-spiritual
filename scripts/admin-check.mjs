import { readFileSync } from "node:fs";
const uid = process.env.SKB_ADMIN_UIDS?.trim();
if (
  !uid ||
  uid.includes(",") ||
  !readFileSync("firestore.rules", "utf8").includes(
    "request.auth.uid == '" + uid + "'",
  )
)
  throw Error("Check the single owner UID against firestore.rules");
if (
  !process.env.FIREBASE_WEB_API_KEY ||
  process.env.FIREBASE_PROJECT_ID !== "skb-spiritual" ||
  process.env.NEXT_PUBLIC_SKB_EMULATORS === "1"
)
  throw Error("Check Web key, project ID and emulator settings");
console.log(
  "Local project, owner and Web key configuration present. No remote access tested.",
);
