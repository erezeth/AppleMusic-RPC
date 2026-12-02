import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const cli = path.join(root, "node_modules", "@tauri-apps", "cli", "tauri.js");
const tauri = spawnSync(process.execPath, [cli, ...args], { stdio: "inherit" });
if (tauri.status !== 0) {
  process.exit(tauri.status ?? 1);
}

if (args[0] === "build") {
  const rename = path.join(path.dirname(fileURLToPath(import.meta.url)), "rename-installer.js");
  const result = spawnSync(process.execPath, [rename], { stdio: "inherit" });
  process.exit(result.status ?? 1);
}
