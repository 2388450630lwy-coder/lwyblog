// Run after npm run build so this checks the actual GitHub Pages payload.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import sharp from "sharp";

const root = new URL("../dist/", import.meta.url);
const page = "/unity-quiz.html";
const read = path => readFile(new URL("." + path, root));
const source = (await read("/unity-quiz-sw.js")).toString();
const events = {};
const origin = "https://www.lwyzyc.com";
const self = { location:{origin}, addEventListener:(name, handler) => events[name] = handler };
const {files, development, revision} = runInNewContext(source + "\n({files, development, revision})", {self, URL});
assert.equal(development, false);
assert.match(revision, /^[0-9a-f]{16}$/);

const html = (await read(page)).toString();
const presets = runInNewContext(html.match(/const appIcons = .*;/)[0] + "\nappIcons");
const expected = new Set([page]);
for (const id of Object.keys(presets)) {
  const path = "/unity-quiz-app/" + id;
  expected.add(path + ".webmanifest");
  const manifest = JSON.parse(await read(path + ".webmanifest"));
  assert.equal(manifest.id, page);
  assert.equal(manifest.scope, page);
  assert.equal(manifest.start_url, page + "?icon=" + id);
  assert.equal(manifest.display, "standalone");
  for (const n of [180,192,512]) {
    const file = path + "-" + n + ".png";
    expected.add(file);
    const image = await sharp(await read(file)).metadata();
    assert.deepEqual([image.format,image.width,image.height], ["png",n,n]);
    if (n !== 180) assert.ok(manifest.icons.some(icon =>
      icon.sizes === n + "x" + n && icon.type === "image/png" && new URL(icon.src, origin + path).pathname === file));
  }
}
assert.deepEqual(new Set(files), expected);
for (const [method,url] of [["GET",origin + "/"],["GET",origin + "/another.html"],["POST",origin + page],["GET","https://example.org" + page]]) {
  events.fetch({request:{url,method},respondWith:()=>assert.fail("Unexpected interception of " + url)});
}
console.log(`Unity PWA ${revision} · ${files.length} assets, manifests, icon dimensions and fetch isolation passed.`);
