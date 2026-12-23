import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const root = new URL("../public/", import.meta.url);
const page = "/unity-quiz.html";
const folder = "unity-quiz-app";
const files = [page];
const worker = await readFile(new URL("unity-quiz-sw.js", import.meta.url), "utf8");
const development = process.argv.includes("--dev");
const hash = createHash("sha256").update(worker).update(await readFile(new URL("unity-quiz.html", root)));
await mkdir(new URL(folder + "/", root), { recursive:true });

async function asset(name, data) {
  const path = folder + "/" + name;
  files.push("/" + path);
  hash.update(path).update(data);
  await writeFile(new URL(path, root), data);
}

// Full-bleed backgrounds leave the corner mask to the operating system.
const art = {
  cube: ["#78ead3", "#16a39f", `
    <path d="M32 11 52 22 32 33 12 22Z" fill="#fffdf1"/>
    <path d="M12 22 32 33V55L12 43Z" fill="#c6f9ed"/>
    <path d="M52 22 32 33V55L52 43Z" fill="#71daca"/>
    <path d="M32 11 52 22V43L32 55 12 43V22Z M12 22 32 33 52 22 M32 33V55" fill="none" stroke="#20676f" stroke-width="2.3"/>
    <path d="M18 31v6q0 4 4 6t4-2v-6" fill="none" stroke="#20676f" stroke-width="3"/>
    <path d="m48 7 1.5 4.5L54 13l-4.5 1.5L48 19l-1.5-4.5L42 13l4.5-1.5Z" fill="#fff3a4"/>`],
  plane: ["#a3bff9", "#7468bf", `
    <path d="M4 42Q21 57 22 41T12 43Q13 55 28 46" stroke="white" opacity=".8" stroke-dasharray="2 4" fill="none" stroke-width="2"/>
    <path d="M9 26 55 11 40 52 28 36Z" fill="#fffdf6" stroke="#484983" stroke-width="2.2"/>
    <path d="M55 11 28 36 25 48 35 43 28 36Z" fill="#a8c1fa" stroke="#484983" stroke-width="2.2"/>
    <path d="m16 9 1.5 5.5L23 16l-5.5 1.5L16 23l-1.5-5.5L9 16l5.5-1.5Z" fill="#ffeda3"/>`],
  moon: ["#505b93", "#242340", `
    <path d="M30 10A22 22 0 1 0 54 38Q41 43 32 34T30 10" fill="#ffda85" stroke="#fff3b5" stroke-width="2"/>
    <path d="m44 11 2.5 8.5L55 22l-8.5 2.5L44 33l-2.5-8.5L33 22l8.5-2.5Z" fill="#fff8dc"/>
    <circle cx="14" cy="13" r="2" fill="#ffd798"/><circle cx="55" cy="30" r="1.6" fill="#a3efee"/>
    <path d="M18 34q3 4 6 0m3 6q3 4 6 0" stroke="#775354" stroke-width="2" fill="none"/>`],
  sprout: ["#fff1b6", "#ffad80", `
    <g stroke="#486851" stroke-width="2.3"><path d="M32 43Q8 45 10 22Q32 20 32 43" fill="#99db94"/>
    <path d="M32 36Q31 10 54 12Q56 34 32 36" fill="#5ac6a4"/>
    <path d="M32 50V36L44 23M32 43 20 32" fill="none"/></g>
    <path d="M15 53Q32 41 49 53" fill="#fff8df" stroke="#9b6754" stroke-width="2.4"/>
    <path d="m21 7 1.5 5.5L28 14l-5.5 1.5L21 21l-1.5-5.5L14 14l5.5-1.5Z" fill="#fff"/>`],
};

for (const [id, [top, bottom, motif]] of Object.entries(art)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 64 64" stroke-linejoin="round" stroke-linecap="round">
    <defs><linearGradient id="bg" x2=".35" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs>
    <rect width="64" height="64" fill="url(#bg)"/>${motif}</svg>`;
  const icons = [];
  for (const size of [180, 192, 512]) {
    const src = `${id}-${size}.png`;
    await asset(src, await sharp(Buffer.from(svg)).resize(size).png().toBuffer());
    if (size !== 180) icons.push({src, sizes:`${size}x${size}`, type:"image/png"});
  }
  await asset(id + ".webmanifest", JSON.stringify({
    id:page, scope:page, start_url:page + "?icon=" + id, name:"Unity 面试题库", short_name:"Unity 题库",
    lang:"zh-CN", display:"standalone", theme_color:"#ffffff", background_color:"#ffffff", icons,
  }, null, 2));
}
const revision = hash.digest("hex").slice(0, 16);
const config = `const revision = "${revision}", development = ${development}, files = ${JSON.stringify(files)};\n`;
await writeFile(new URL("unity-quiz-sw.js", root), config + worker);
console.log(`Unity quiz PWA ${revision} · ${files.length} files`);
