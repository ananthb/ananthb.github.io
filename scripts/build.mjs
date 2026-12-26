#!/usr/bin/env node
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const OWNER = "ananthb";
const EXCLUDED = new Set(["ananthb", "ananthb.github.io"]);

const headers = {
  Accept: "application/vnd.github+json",
  "User-Agent": "ananthb.github.io-builder",
};
if (process.env.GITHUB_TOKEN) {
  headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
}

async function fetchRepos() {
  const repos = [];
  for (let page = 1; page <= 10; page++) {
    const url = `https://api.github.com/users/${OWNER}/repos?type=owner&per_page=100&page=${page}`;
    const resp = await fetch(url, { headers });
    if (!resp.ok) {
      throw new Error(`GitHub API ${resp.status}: ${await resp.text()}`);
    }
    const batch = await resp.json();
    if (!Array.isArray(batch) || batch.length === 0) break;
    repos.push(...batch);
    if (batch.length < 100) break;
  }
  return repos
    .filter((r) => !r.private && !r.fork && !r.archived && !EXCLUDED.has(r.name))
    .sort((a, b) => {
      if (b.stargazers_count !== a.stargazers_count) {
        return b.stargazers_count - a.stargazers_count;
      }
      return new Date(b.pushed_at) - new Date(a.pushed_at);
    });
}

function esc(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function normalizeUrl(raw) {
  const s = (raw ?? "").trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s;
  return `https://${s}`;
}

function linkLabel(url) {
  return url.includes("github.io/") ? "Docs" : "Site";
}

function renderCard(repo) {
  const homepage = normalizeUrl(repo.homepage);
  const hasHomepage = homepage && homepage !== repo.html_url;
  const primaryHref = hasHomepage ? homepage : repo.html_url;
  const desc = repo.description
    ? `<p class="desc">${esc(repo.description)}</p>`
    : `<p class="desc muted">No description yet.</p>`;
  const lang = repo.language
    ? `<span class="lang">${esc(repo.language)}</span>`
    : "";
  const stars =
    repo.stargazers_count > 0
      ? `<span class="stars" title="GitHub stars">★ ${repo.stargazers_count}</span>`
      : "";

  const links = [];
  if (hasHomepage) {
    links.push(`<a href="${esc(homepage)}">${linkLabel(homepage)}</a>`);
  }
  links.push(`<a href="${esc(repo.html_url)}">Source</a>`);

  return `      <article class="card">
        <div class="card-head">
          <h2><a href="${esc(primaryHref)}">${esc(repo.name)}</a></h2>
          <div class="meta">${lang}${stars}</div>
        </div>
        ${desc}
        <div class="links">${links.join('<span class="dot" aria-hidden="true">·</span>')}</div>
      </article>`;
}

function renderHtml(repos) {
  const updated = new Date().toISOString().slice(0, 10);
  const cards = repos.map(renderCard).join("\n");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Ananth Bhaskararaman — Open Source</title>
  <meta name="description" content="Open-source projects, tools, and documentation by Ananth Bhaskararaman.">
  <style>
    :root {
      --bg: #ffffff;
      --surface: #f8fafc;
      --border: #e2e8f0;
      --ink: #0f172a;
      --ink-2: #475569;
      --muted: #64748b;
      --accent: #2563eb;
      --pill-bg: #eff6ff;
      --pill-ink: #1d4ed8;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #0b0f17;
        --surface: #111827;
        --border: #1f2937;
        --ink: #f8fafc;
        --ink-2: #cbd5e1;
        --muted: #94a3b8;
        --accent: #60a5fa;
        --pill-bg: #1e293b;
        --pill-ink: #93c5fd;
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif;
      background: var(--bg);
      color: var(--ink);
      line-height: 1.55;
      -webkit-font-smoothing: antialiased;
    }
    .wrap {
      max-width: 960px;
      margin: 0 auto;
      padding: 48px 20px 64px;
    }
    header {
      margin-bottom: 36px;
      padding-bottom: 20px;
      border-bottom: 1px solid var(--border);
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px 24px;
    }
    header h1 {
      margin: 0;
      font-size: 24px;
      font-weight: 700;
      letter-spacing: -0.02em;
    }
    header p {
      margin: 4px 0 0;
      color: var(--ink-2);
      font-size: 15px;
    }
    nav {
      display: flex;
      gap: 16px;
      font-size: 14px;
    }
    a {
      color: var(--accent);
      text-decoration: none;
    }
    a:hover { text-decoration: underline; }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 16px;
    }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 18px 20px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .card-head {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 10px;
    }
    .card h2 {
      margin: 0;
      font-size: 16px;
      font-weight: 600;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }
    .card h2 a { color: var(--ink); }
    .card h2 a:hover { color: var(--accent); }
    .meta {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
      font-size: 12px;
      color: var(--muted);
    }
    .lang {
      background: var(--pill-bg);
      color: var(--pill-ink);
      padding: 2px 8px;
      border-radius: 999px;
      font-weight: 500;
    }
    .desc {
      margin: 0;
      font-size: 14px;
      color: var(--ink-2);
      flex: 1;
    }
    .muted { color: var(--muted); font-style: italic; }
    .links {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 13px;
      font-weight: 500;
    }
    .dot { color: var(--muted); }
    footer {
      margin-top: 48px;
      padding-top: 20px;
      border-top: 1px solid var(--border);
      font-size: 13px;
      color: var(--muted);
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 8px;
    }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <h1>Ananth Bhaskararaman</h1>
        <p>Open-source projects &amp; documentation (${repos.length} repositories)</p>
      </div>
      <nav>
        <a href="https://github.com/ananthb">GitHub</a>
        <a href="https://coredump.blog">Blog</a>
      </nav>
    </header>
    <main class="grid">
${cards}
    </main>
    <footer>
      <span>Auto-generated from public GitHub repositories.</span>
      <span>Updated ${updated}</span>
    </footer>
  </div>
</body>
</html>
`;
}

const repos = await fetchRepos();
const outDir = join(process.cwd(), "dist");
await mkdir(outDir, { recursive: true });
await writeFile(join(outDir, "index.html"), renderHtml(repos), "utf8");
console.log(`Generated dist/index.html with ${repos.length} repositories`);
