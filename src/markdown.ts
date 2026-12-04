import type { ImageRef } from "./types";

const FRONTMATTER_RE = /^---\s*\r?\n[\s\S]*?\r?\n---\s*(?:\r?\n|$)/;
const MD_IMAGE_RE = /!\[([^\]]*)\]\(([^)]+)\)/g;
const WIKI_IMAGE_RE = /!\[\[([^\]]+)\]\]/g;
const H1_RE = /^#\s+(.+)$/m;

const IMAGE_EXTS = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg"]);

export function stripFrontmatter(rawText: string): string {
  const match = FRONTMATTER_RE.exec(rawText);
  if (!match) {
    return rawText;
  }
  return rawText.slice(match[0].length);
}

export function extractTitleFallback(body: string, fileBasename: string): string {
  const m = H1_RE.exec(body);
  return m ? m[1].trim() : fileBasename;
}

export function asStringList(val: unknown): string[] {
  if (val === null || val === undefined) return [];
  if (Array.isArray(val)) {
    return val.map((x) => String(x).trim()).filter(Boolean);
  }
  if (typeof val === "string") {
    return val
      .split(/[,，]/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  const s = String(val).trim();
  return s ? [s] : [];
}

function getExtension(name: string): string {
  const idx = name.lastIndexOf(".");
  return idx >= 0 ? name.slice(idx).toLowerCase() : "";
}

function getBasename(pathStr: string): string {
  const normalized = pathStr.replace(/\\/g, "/");
  const parts = normalized.split("/");
  return parts[parts.length - 1] || normalized;
}

export function extractImageRefs(body: string): ImageRef[] {
  const refs: ImageRef[] = [];
  const seen = new Set<string>();

  for (const m of body.matchAll(MD_IMAGE_RE)) {
    const rawSyntax = m[0];
    if (seen.has(rawSyntax)) continue;
    let target = m[2].trim();
    if (target.includes(" ") && (target.endsWith('"') || target.endsWith("'"))) {
      const lastSpace = target.lastIndexOf(" ");
      target = target.slice(0, lastSpace).trim();
    }
    if (target.startsWith("<") && target.endsWith(">")) {
      target = target.slice(1, -1).trim();
    }
    if (/^(https?:\/\/|data:|obsidian:\/\/)/i.test(target)) {
      continue;
    }
    seen.add(rawSyntax);
    const noAnchor = target.split("#")[0];
    let decoded = noAnchor;
    try {
      decoded = decodeURIComponent(noAnchor);
    } catch {
      decoded = noAnchor;
    }
    refs.push({
      rawSyntax,
      rawTarget: target,
      decodedTarget: decoded,
      filename: getBasename(decoded),
      exists: false,
      isWikilink: false,
      resolvedVaultPath: null,
    });
  }

  for (const m of body.matchAll(WIKI_IMAGE_RE)) {
    const rawSyntax = m[0];
    if (seen.has(rawSyntax)) continue;
    const inner = m[1].trim();
    const target = inner.split("|")[0].split("#")[0].trim();
    if (!IMAGE_EXTS.has(getExtension(target))) {
      continue;
    }
    seen.add(rawSyntax);
    refs.push({
      rawSyntax,
      rawTarget: target,
      decodedTarget: target,
      filename: getBasename(target),
      exists: false,
      isWikilink: true,
      resolvedVaultPath: null,
    });
  }

  return refs;
}

export function rewriteOutboundImages(body: string, urlMap: Record<string, string>): string {
  let out = body;
  for (const [rawSyntax, remoteUrl] of Object.entries(urlMap)) {
    let alt = "";
    const mdMatch = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(rawSyntax);
    if (mdMatch) {
      alt = mdMatch[1];
    } else if (rawSyntax.startsWith("![[") && rawSyntax.endsWith("]]")) {
      const inner = rawSyntax.slice(3, -2);
      if (inner.includes("|")) {
        const candidate = inner.split("|", 2)[1].trim();
        if (!/^\d+$/.test(candidate)) {
          alt = candidate;
        }
      }
    }
    out = out.split(rawSyntax).join(`![${alt}](${remoteUrl})`);
  }
  return out;
}

export function extractPlainSummary(body: string, maxChars = 140): string {
  let cleaned = body.replace(/```[\s\S]*?```/g, " ");
  cleaned = cleaned.replace(/!\[\[[^\]]+\]\]/g, " ");
  cleaned = cleaned.replace(/!\[[^\]]*\]\([^)]+\)/g, " ");
  cleaned = cleaned.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
  cleaned = cleaned.replace(/^#{1,6}\s+/gm, "");
  cleaned = cleaned.replace(/[`*_~>|]/g, " ");
  cleaned = cleaned.replace(/\s+/g, " ").trim();
  if (cleaned.length <= maxChars) {
    return cleaned;
  }
  return `${cleaned.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}

export function countCodeFences(body: string): number {
  let count = 0;
  for (const line of body.split(/\r?\n/)) {
    if (/^\s*```/.test(line)) {
      count += 1;
    }
  }
  return count;
}

export function simpleContentHash(text: string): string {
  // Deterministic 64-bit FNV-1a (two independent 32-bit lanes) — pure JS, cross-platform
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= (code ^ (i & 0xff));
    h2 = Math.imul(h2, 0x01000193);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0).toString(16).padStart(8, "0")}`;
}

export function guessMimeType(filename: string): string {
  switch (getExtension(filename)) {
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".gif":
      return "image/gif";
    case ".webp":
      return "image/webp";
    case ".svg":
      return "image/svg+xml";
    default:
      return "application/octet-stream";
  }
}
