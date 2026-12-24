// Local packaging only. Keep both the private link and its password outside the site.
import { execFileSync } from "node:child_process";
import { createCipheriv, createHash, pbkdf2Sync, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, readdirSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const home = join(process.env.LOCALAPPDATA, "LFrameworkViewer");
const repo = join(home, "source.git");
const git = (args, input) => execFileSync("git", ["-C", repo, ...args], { input, maxBuffer: 256 << 20 });
git(["fetch", "--depth=1", "--no-tags", "origin", "dev"]);
const revision = git(["rev-parse", "FETCH_HEAD"]).toString().trim();
const files = git(["ls-tree", "-rz", revision]).toString().split("\0").filter(Boolean).map(row => {
  const [meta, path] = row.split("\t");
  const id = meta.split(" ")[2];
  const kind = /\.(dll|exe|dylib|ttf|pdb|bank|pdf|xlsx|bytes)$/i.test(path) ? "binary" :
    /\.png$/i.test(path) ? "image" : "text";
  return { id, path, kind };
});
if (!files.length) throw new Error("No project files found");

const link = new URL(readFileSync(join(home, "dev-link.txt"), "utf8").trim());
const secret = link.hash.slice(1);
const password = readFileSync(join(home, "dev-password.txt"), "utf8").trim();
if (!/^[\w-]{32}$/.test(secret) || !password) throw new Error("Missing private link or password");
const salt = randomBytes(16);
const key = pbkdf2Sync(secret + ":" + password, salt, 600000, 32, "sha256");
function encrypt(value) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, nonce);
  const zipped = gzipSync(JSON.stringify(value));
  return Buffer.concat([nonce, cipher.update(zipped), cipher.final(), cipher.getAuthTag()]);
}

// Encrypt small groups independently so opening a file never loads the entire project.
const parts = new Map();
let group = [], bytes = 0;
function flush() {
  if (!group.length) return;
  const data = encrypt(group.map(item => item.content));
  const part = createHash("sha256").update(data).digest("hex").slice(0, 24);
  parts.set(part + ".bin", data);
  group.forEach(({ file }, slot) => Object.assign(file, { part, slot }));
  group = [];
  bytes = 0;
}

for (const kind of ["text", "image"]) {
  const entries = files.filter(f => f.kind === kind);
  const blobs = git(["cat-file", "--batch"], entries.map(f => f.id + "\n").join(""));
  let offset = 0;
  for (const file of entries) {
    const end = blobs.indexOf(10, offset);
    const [oid, type, size] = blobs.toString("ascii", offset, end).split(" ");
    if (oid !== file.id || type !== "blob") throw new Error("Missing file: " + file.path);
    offset = end + 1 + Number(size) + 1;
    const raw = blobs.subarray(end + 1, offset - 1);
    file.size = raw.length;
    let content;
    if (kind === "image") {
      content = raw.toString("base64");
    } else if (raw[0] === 255 && raw[1] === 254) {
      content = new TextDecoder("utf-16le").decode(raw);
    } else if (raw.includes(0)) {
      file.kind = "binary";
      continue;
    } else {
      try { content = new TextDecoder("utf-8", { fatal: true }).decode(raw); }
      catch { content = new TextDecoder("gb18030").decode(raw); }
    }
    if (kind === "text" && /-----BEGIN [\w ]*PRIVATE KEY-----|gh[pousr]_\w{32}|github_pat_|AKIA[A-Z0-9]{16}|(?:password|secret|token|apiKey)[" ]*[:=]\s*"[^"\n]{5,}"|:\/\/[^/\s]+:[^/\s]+@/i.test(content)) {
      throw new Error("Check possible credential in " + file.path);
    }
    if (bytes + raw.length > 2 * 1024 * 1024) flush();
    group.push({ file, content });
    bytes += raw.length;
  }
  flush();
}

const dir = "public/lframework";
mkdirSync(dir, { recursive: true });
for (const [name, data] of parts) writeFileSync(join(dir, name), data);
const manifest = encrypt({ revision, files });
writeFileSync(join(dir, "source.bin"), Buffer.concat([salt, manifest]));
for (const name of readdirSync(dir)) {
  if (/^[a-f0-9]{24}\.bin$/.test(name) && !parts.has(name)) unlinkSync(join(dir, name));
}
console.log("dev", revision, files.length, "files,", parts.size, "parts");
for (const kind of ["text", "image", "binary"]) console.log(kind, files.filter(f => f.kind === kind).length);
