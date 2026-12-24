// Run locally. Only the authenticated ciphertext belongs in the blog repository.
import { execFileSync } from "node:child_process";
import { createCipheriv, pbkdf2Sync, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const home = join(process.env.LOCALAPPDATA, "LFrameworkViewer");
const repo = join(home, "source.git");
const git = (args, input) => execFileSync("git", ["-C", repo, ...args], { input, maxBuffer: 64 << 20 });
git(["fetch", "--depth=1", "--no-tags", "origin", "main"]);
const revision = git(["rev-parse", "FETCH_HEAD"]).toString().trim();
const entries = git(["ls-tree", "-rz", revision]).toString().split("\0")
  .filter(row => row.startsWith("100644 blob ") || row.startsWith("100755 blob "))
  .map(row => {
    const [meta, path] = row.split("\t");
    return { id: meta.split(" ")[2], path };
  })
  .filter(({ path }) => path === "README.md" ||
    (/^(client\/Assets\/Scripts|Server|Tools|Tables\/Excel\/tools)\/.+\.(cs|asmdef|proto)$/.test(path)
      && !path.includes("/ThirdParty/")));
if (!entries.length) throw new Error("No source files found");

const blobs = git(["cat-file", "--batch"], entries.map(e => e.id + "\n").join(""));
let offset = 0;
const files = entries.map(({ id, path }) => {
  const end = blobs.indexOf(10, offset);
  const [oid, kind, size] = blobs.toString("ascii", offset, end).split(" ");
  if (oid !== id || kind !== "blob") throw new Error("Missing source file: " + path);
  offset = end + 1 + Number(size) + 1;
  const text = new TextDecoder("utf-8", { fatal: true }).decode(blobs.subarray(end + 1, offset - 1));
  if (/-----BEGIN [\w ]*PRIVATE KEY-----|gh[pousr]_[\w]{32}|github_pat_|AKIA[A-Z0-9]{16}|(?:password|secret|token|apiKey)\s*=\s*"[^"]{5,}"/i.test(text)) {
    throw new Error("Check possible credential in " + path);
  }
  return { path, text };
});

const password = readFileSync(join(home, "access.txt"), "utf8").trim();
if (password.length < 20) throw new Error("Use a randomly generated access code of at least 20 characters");
const salt = randomBytes(16);
const nonce = randomBytes(12);
const key = pbkdf2Sync(password, salt, 600000, 32, "sha256");
const cipher = createCipheriv("aes-256-gcm", key, nonce);
const compressed = gzipSync(JSON.stringify({ revision, files }), { level: 9 });
const output = Buffer.concat([salt, nonce, cipher.update(compressed), cipher.final(), cipher.getAuthTag()]);
mkdirSync("public/lframework", { recursive: true });
writeFileSync("public/lframework/source.bin", output);
console.log(revision.slice(0, 8), files.length, "files,", output.length, "encrypted bytes");
