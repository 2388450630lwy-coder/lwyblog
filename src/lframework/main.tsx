import { useState, useMemo, useEffect, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import hljs from "highlight.js/lib/core";
import csharp from "highlight.js/lib/languages/csharp";
import protobuf from "highlight.js/lib/languages/protobuf";
import json from "highlight.js/lib/languages/json";
import markdown from "highlight.js/lib/languages/markdown";
import yaml from "highlight.js/lib/languages/yaml";
import xml from "highlight.js/lib/languages/xml";
import "highlight.js/styles/github.css";
import "./style.css";

hljs.registerLanguage("cs", csharp);
hljs.registerLanguage("proto", protobuf);
hljs.registerLanguage("asmdef", json);
hljs.registerLanguage("md", markdown);
hljs.registerLanguage("json", json);
hljs.registerLanguage("yaml", yaml);
hljs.registerLanguage("xml", xml);
hljs.registerAliases(["prefab", "meta", "asset", "unity", "mat", "spriteatlas"], { languageName: "yaml" });
hljs.registerAliases(["csproj", "xsd", "plist"], { languageName: "xml" });

type SourceFile = { path: string; id: string; size?: number } & (
  { kind: "binary" } | { kind: "image" | "text"; part: string; slot: number }
);
type Snapshot = { revision: string; files: SourceFile[]; key: CryptoKey };
const linkKey = () => location.hash.slice(1);

async function readEncrypted(data: Uint8Array<ArrayBuffer>, key: CryptoKey) {
  const compressed = await crypto.subtle.decrypt({
    name: "AES-GCM", iv: data.subarray(0, 12),
  }, key, data.subarray(12));
  const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).json();
}

async function unlock(password: string): Promise<Snapshot> {
  if (!crypto.subtle || !window.DecompressionStream) throw new Error("请使用新版浏览器，通过 HTTPS 访问。");
  const response = await fetch("/lframework/source.bin", { cache: "no-store" });
  if (!response.ok) throw new Error("暂时无法加载源码，请稍后再试。");
  const data = new Uint8Array(await response.arrayBuffer());
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(linkKey() + ":" + password), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey({
    name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt: data.subarray(0, 16),
  }, material, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  const manifest = await readEncrypted(data.subarray(16), key)
    .catch(() => { throw new Error("访问链接或密码不正确，请重试。"); });
  return { ...manifest, key };
}

function Brand() {
  return <strong className="brand"><svg viewBox="0 0 32 32" aria-hidden="true">
    <path d="M16 2 30 10 16 18 2 10Z" fill="#19aa86" />
    <path d="m2 14 14 8 14-8v5l-14 8L2 19Z" fill="#116455" />
    <path d="m2 22 14 8 14-8" fill="none" stroke="#116455" strokeWidth="2" />
  </svg>LFramework</strong>;
}

function Gate({ open }: { open: (data: Snapshot) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = event.currentTarget.elements.namedItem("password") as HTMLInputElement;
    const password = input.value.trim();
    input.value = "";
    setError("");
    setBusy(true);
    try {
      open(await unlock(password));
    } catch (e) {
      setError(e instanceof TypeError ? "网络连接失败，请重试。" : (e as Error).message);
      setBusy(false);
      input.focus();
    }
  }
  return <div className="gate">
    <header><Brand /><a href="/">返回博客 ↗</a></header>
    <main className="panel">
      <div className="drawing" aria-hidden="true">
        <span>LF　/　01</span>
        <svg viewBox="0 0 360 320" fill="none" strokeLinejoin="round" strokeLinecap="round">
          <defs>
            <pattern id="lines" width="5" height="5" patternUnits="userSpaceOnUse">
              <path d="M0 0V5" stroke="#8dbfac" strokeWidth="1.4"/>
            </pattern>
            <g id="plate" stroke="currentColor" strokeWidth="1.7">
              <path d="M60 125v12l120 68 120-68v-12" fill="#97c9b3"/>
              <path d="M60 125v12l120 68v-12z" fill="#e0f3de"/>
              <path d="M60 125 180 57l120 68-120 68z" fill="inherit"/>
            </g>
          </defs>
          <g stroke="#7da998" strokeDasharray="4 5">
            <path d="M180 8v302M18 101l324 184M18 285l324-184M60 88v150M300 88v150"/>
          </g>
          <use href="#plate" y="78" fill="#e2f2e4"/>
          <path d="M60 203l120 68 120-68-120-68z" fill="url(#lines)"/>
          <use href="#plate" y="39" fill="#a1e1c4"/>
          <use href="#plate" fill="#f3fae9"/>
          <path d="m84 125 96-54 96 54-96 54z" stroke="#99c4b0" strokeDasharray="3 4"/>
          <g transform="translate(180 124) matrix(1 .56 -1 .56 0 0)" stroke="#137a61" strokeWidth="7">
            <path d="m-23-17-17 17 17 17M23-17 40 0 23 17M8-29-8 29"/>
          </g>
          <g fill="#f4fff2" stroke="currentColor" strokeWidth="1.6">
            <circle cx="60" cy="125" r="4"/><circle cx="300" cy="125" r="4"/>
            <circle cx="180" cy="57" r="4"/><circle cx="180" cy="193" r="4"/>
          </g>
        </svg>
        <span>UNITY　/　C#</span>
      </div>
      <form onSubmit={submit}>
        <div className="eyebrow"><svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
          <rect x="3" y="7" width="10" height="8" rx="2"/><path d="M5 7V5a3 3 0 0 1 6 0v2m-3 3v2"/>
        </svg>私有仓库 · 只读</div>
        <h1>浏览工程</h1>
        <p>LFramework · dev 分支</p>
        {!linkKey() ? <p className="missing">此页面需要专属访问链接。请使用项目所有者分享的完整链接打开，再输入密码。</p> : <>
        <label htmlFor="password">访问密码</label>
        <input id="password" name="password" type="password" placeholder="请输入密码" required autoComplete="off" readOnly={busy} />
        <button className="submit" disabled={busy}>{busy ? "正在解锁…" : "解锁工程"}<span>→</span></button>
        <div className="status" role="alert">{error}</div>
        </>}
      </form>
    </main>
    <footer>密码仅在本地用于解密，刷新页面后需重新输入。</footer>
  </div>;
}

type Folder = { folders: Map<string, Folder>; files: SourceFile[] };
function tree(files: SourceFile[]) {
  const root: Folder = { folders: new Map(), files: [] };
  for (const file of files) {
    let current = root;
    for (const name of file.path.split("/").slice(0, -1)) {
      if (!current.folders.has(name)) current.folders.set(name, { folders: new Map(), files: [] });
      current = current.folders.get(name)!;
    }
    current.files.push(file);
  }
  return root;
}

function Directory({ folder, current, select, filtered }: {
  folder: Folder; current: SourceFile; select: (file: SourceFile) => void; filtered: boolean;
}) {
  return <>
    {[...folder.folders].map(([name, child]) => <Branch key={name} name={name}
      folder={child} current={current} select={select} filtered={filtered} />)}
    {folder.files.map(file => <button key={file.path} title={file.path}
      aria-current={current === file ? "true" : undefined} onClick={() => select(file)}>
      {file.path.split("/").pop()}
    </button>)}
  </>;
}

function Branch({ name, ...props }: { name: string } & Parameters<typeof Directory>[0]) {
  const [expanded, setExpanded] = useState(props.filtered);
  return <details open={expanded} onToggle={e => setExpanded(e.currentTarget.open)}>
    <summary>{name}</summary>
    {expanded && <Directory {...props} />}
  </details>;
}

function Content({ file, secret }: { file: SourceFile; secret: CryptoKey }) {
  const [content, setContent] = useState<string>();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (file.kind === "binary") return;
    const controller = new AbortController();
    const { signal } = controller;
    fetch("/lframework/" + file.part + ".bin", { signal })
      .then(async response => {
        if (!response.ok) throw new Error();
        const values = await readEncrypted(new Uint8Array(await response.arrayBuffer()), secret);
        if (!signal.aborted) setContent(values[file.slot]);
      })
      .catch(() => { if (!signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [file, secret, retry]);
  if (file.kind === "binary") return <div className="preview">
    <strong>二进制文件 · {file.path.split(".").pop()?.toUpperCase()}</strong>
    <p>此格式不支持在线预览。</p><small>Git blob · {file.id.slice(0, 12)}</small>
  </div>;
  if (failed) return <div className="preview"><p>文件加载失败。</p>
    <button onClick={() => { setFailed(false); setRetry(retry + 1); }}>重新加载</button></div>;
  if (content === undefined) return <div className="preview">正在加载…</div>;
  if (file.kind === "image") return <div className="preview image">
    <img alt={file.path} src={"data:image/png;base64," + content} />
  </div>;
  const language = file.path.split(".").pop()!.toLowerCase();
  const count = content.replace(/\n$/, "").split("\n").length;
  return <pre><span className="numbers" aria-hidden="true">{Array.from({ length: count }, (_, i) => i + 1).join("\n")}</span>
    {content.length < 200000 && hljs.getLanguage(language)
      ? <code dangerouslySetInnerHTML={{ __html: hljs.highlight(content, { language }).value }} />
      : <code>{content}</code>}
  </pre>;
}

function Viewer({ snapshot, lock }: { snapshot: Snapshot; lock: () => void }) {
  const [file, setFile] = useState(snapshot.files.find(f => f.path === "README.md") ?? snapshot.files[0]);
  const [query, setQuery] = useState("");
  const [showTree, setShowTree] = useState(false);
  const term = query.trim().toLowerCase();
  const matches = useMemo(() => snapshot.files.filter(f => f.path.toLowerCase().includes(term)), [snapshot, term]);
  const folders = useMemo(() => tree(matches), [matches]);
  function select(next: SourceFile) { setFile(next); setShowTree(false); }
  return <main className="viewer">
    <header><Brand /><small>dev　/　{snapshot.revision.slice(0, 8)}　·　只读</small>
      <button onClick={lock}>重新上锁</button>
    </header>
    <div className={showTree ? "workspace browsing" : "workspace"}>
      <aside>
        <div className="search"><input type="search" aria-label="搜索文件名或路径" placeholder="搜索文件名或路径" value={query} onChange={e => setQuery(e.target.value)} /></div>
        <div className="caption">dev · 工程目录 · {matches.length} 个文件</div>
        <nav aria-label="项目目录">
          {matches.length === 0 ? <p>没有匹配的文件</p> :
            <Directory key={term} folder={folders} current={file} select={select} filtered={!!term && matches.length <= 100} />}
        </nav>
      </aside>
      <section>
        <div className="path"><button onClick={() => setShowTree(!showTree)}>{showTree ? "关闭" : "目录"}</button>
          <b>{file.path}</b><small>{file.size === undefined ? "二进制" : (file.size / 1024).toFixed(1) + " KB"}</small>
        </div>
        <Content key={file.path} file={file} secret={snapshot.key} />
      </section>
    </div>
  </main>;
}

function App() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  useEffect(() => {
    const hide = () => setSnapshot(null);
    window.addEventListener("pagehide", hide);
    const reload = () => location.reload();
    window.addEventListener("hashchange", reload);
    return () => {
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("hashchange", reload);
    };
  }, []);
  return snapshot ? <Viewer snapshot={snapshot} lock={() => setSnapshot(null)} /> : <Gate open={setSnapshot} />;
}

createRoot(document.getElementById("root")!).render(<App />);
