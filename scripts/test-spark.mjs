import {
  mkdtempSync,
  cpSync,
  readFileSync,
  writeFileSync,
  symlinkSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
const cwd = mkdtempSync(join(tmpdir(), "skb-test-"));
const env = {
  ...process.env,
  NEXT_PUBLIC_SKB_EMULATORS: "1",
  FIREBASE_WEB_API_KEY: "demo-key",
  FIREBASE_PROJECT_ID: "demo-skb",
  NEXT_TELEMETRY_DISABLED: "1",
};
for (const k of [
  "FIREBASE_PRIVATE_KEY",
  "GOOGLE_APPLICATION_CREDENTIALS",
  "FIREBASE_CLIENT_EMAIL",
  "SKB_ADMIN_UIDS",
])
  delete env[k];
const options = { cwd, env, stdio: "inherit" };
try {
  for (const f of [
    "app",
    "cms",
    "public",
    "scripts",
    "tests",
    "firebase.json",
    "firestore.indexes.json",
    "tsconfig.json",
    "package.json",
    "next.config.ts",
  ])
    cpSync(f, join(cwd, f), { recursive: true });
  symlinkSync(resolve("node_modules"), join(cwd, "node_modules"), "dir");
  const rules = readFileSync("firestore.rules", "utf8").replace(
    /request.auth.uid == '[^']+'/,
    "request.auth.uid == 'local-test-admin'",
  );
  if (!rules.includes("'local-test-admin'"))
    throw Error("Owner configuration missing");
  writeFileSync(join(cwd, "firestore.rules"), rules);
  execFileSync(
    process.execPath,
    ["node_modules/next/dist/bin/next", "build", "--webpack"],
    options,
  );
  execFileSync(
    "firebase",
    [
      "emulators:exec",
      "--only",
      "firestore,auth,hosting",
      "--project",
      "demo-skb",
      "node tests/spark.mjs",
    ],
    options,
  );
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
