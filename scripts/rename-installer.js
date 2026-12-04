import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = path.join(root, "src-tauri", "target", "release", "bundle", "nsis");
const targetName = "KyoPresence-Installer.exe";

if (!fs.existsSync(dir)) {
  console.error(`Installer folder not found: ${dir}`);
  process.exit(1);
}

const source = fs
  .readdirSync(dir)
  .filter((name) => name.endsWith("-setup.exe"))
  .map((name) => ({ name, mtime: fs.statSync(path.join(dir, name)).mtimeMs }))
  .sort((a, b) => b.mtime - a.mtime)[0]?.name;

if (!source) {
  console.error(`No *-setup.exe found in ${dir}`);
  process.exit(1);
}

const sourcePath = path.join(dir, source);
const targetPath = path.join(dir, targetName);

const backupPath = `${targetPath}.${Date.now()}.old`;
if (fs.existsSync(targetPath)) {
  fs.renameSync(targetPath, backupPath);
}
fs.renameSync(sourcePath, targetPath);
try {
  fs.rmSync(backupPath, { force: true, maxRetries: 10, retryDelay: 200 });
} catch (err) {
  console.warn(`Kept ${path.basename(backupPath)}: ${err.message}`);
}
fs.rmSync(sourcePath, { force: true });

console.log(`Renamed ${source} -> ${targetName}`);
