import type { SecurityFinding, SiteTaxonomy } from "./types";

const REDACT_PATTERNS: RegExp[] = [
  /sk-[A-Za-z0-9_-]{12,}/g,
  /AIza[0-9A-Za-z_-]{20,}/g,
  /gh[pousr]_[A-Za-z0-9_]{20,}/g,
  /AKIA[0-9A-Z]{16}/g,
  /LTAI[0-9A-Za-z]{12,}/g,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/g,
  /bearer\s+[A-Za-z0-9._-]{12,}/gi,
];

export function redactText(text: string): string {
  let out = text;
  for (const pat of REDACT_PATTERNS) {
    out = out.replace(pat, (m) => `${m.slice(0, 6)}***REDACTED***`);
  }
  return out;
}

const PLACEHOLDER_HINTS = new Set([
  "password",
  "your_password",
  "your-password",
  "changeme",
  "xxxxxxxx",
  "12345678",
  "example",
  "placeholder",
  "***redacted***",
]);

interface PatternRule {
  ruleId: string;
  en: string;
  zh: string;
  pattern: RegExp;
}

const BLOCK_RULES: PatternRule[] = [
  {
    ruleId: "SECRET_OPENAI_KEY",
    en: "Detected potential API key (sk-...)",
    zh: "检测到疑似 API Key（sk-...）",
    pattern: /\bsk-[A-Za-z0-9_-]{16,}\b/,
  },
  {
    ruleId: "SECRET_GOOGLE_KEY",
    en: "Detected potential Google API key (AIza...)",
    zh: "检测到疑似 Google API Key（AIza...）",
    pattern: /\bAIza[0-9A-Za-z_-]{20,}\b/,
  },
  {
    ruleId: "SECRET_GITHUB_TOKEN",
    en: "Detected potential GitHub token",
    zh: "检测到疑似 GitHub Token",
    pattern: /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/,
  },
  {
    ruleId: "SECRET_AWS_KEY",
    en: "Detected potential AWS access key",
    zh: "检测到疑似 AWS Access Key",
    pattern: /\bAKIA[0-9A-Z]{16}\b/,
  },
  {
    ruleId: "SECRET_ALIYUN_KEY",
    en: "Detected potential cloud access key (LTAI...)",
    zh: "检测到疑似云厂商 AccessKey（LTAI...）",
    pattern: /\bLTAI[0-9A-Za-z]{12,}\b/,
  },
  {
    ruleId: "SECRET_PRIVATE_KEY",
    en: "Detected private key block (BEGIN PRIVATE KEY)",
    zh: "检测到私钥片段（BEGIN PRIVATE KEY）",
    pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  },
  {
    ruleId: "SECRET_PASSWORD_ASSIGN",
    en: "Detected plaintext password or secret assignment",
    zh: "检测到明文密码或密钥赋值",
    pattern:
      /\b(?:password|passwd|pwd|api_key|secret_key|access_token|refresh_token)\b\s*[:=]\s*['"]?([A-Za-z0-9_!@#$%^&*+=.-]{8,})['"]?/i,
  },
  {
    ruleId: "SECRET_BEARER_TOKEN",
    en: "Detected potential Bearer token",
    zh: "检测到疑似 Bearer Token",
    pattern: /\bbearer\s+[A-Za-z0-9._-]{16,}\b/i,
  },
];

const WARN_RULES: PatternRule[] = [
  {
    ruleId: "PRIVACY_PRIVATE_IP",
    en: "Detected private LAN IP address (verify if redaction is needed)",
    zh: "检测到内网 IP 地址（确认是否需要脱敏）",
    pattern:
      /\b(?:10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})\b/,
  },
  {
    ruleId: "PRIVACY_LOCAL_PATH",
    en: "Detected local filesystem user path",
    zh: "检测到本地文件系统用户路径",
    pattern: /(?:[A-Za-z]:\\(?:Users|Documents)\\[^\s'")`]+|\/Users\/[^\s'")`]+)/,
  },
];

export function scanSecretsAndPrivacy(
  body: string,
  lang: "en" | "zh" = "en"
): SecurityFinding[] {
  const findings: SecurityFinding[] = [];
  const lines = body.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const lineNo = i + 1;
    let matchedSpecificKey = false;

    for (const rule of BLOCK_RULES) {
      const m = rule.pattern.exec(rawLine);
      if (!m) continue;
      if (rule.ruleId === "SECRET_PASSWORD_ASSIGN") {
        if (matchedSpecificKey) continue;
        const captured = (m[1] || "").trim().toLowerCase();
        if (PLACEHOLDER_HINTS.has(captured) || captured.startsWith("${")) {
          continue;
        }
      } else if (rule.ruleId !== "SECRET_BEARER_TOKEN") {
        matchedSpecificKey = true;
      }
      findings.push({
        severity: "block",
        ruleId: rule.ruleId,
        message: lang === "zh" ? rule.zh : rule.en,
        line: lineNo,
        snippet: redactText(rawLine.trim().slice(0, 120)),
      });
    }

    for (const rule of WARN_RULES) {
      if (rule.pattern.test(rawLine)) {
        findings.push({
          severity: "warn",
          ruleId: rule.ruleId,
          message: lang === "zh" ? rule.zh : rule.en,
          line: lineNo,
          snippet: rawLine.trim().slice(0, 120),
        });
      }
    }
  }
  return findings;
}

export function checkPostIdGuard(
  postId: string | null,
  localTitle: string,
  site: SiteTaxonomy,
  forceNewPost: boolean,
  lang: "en" | "zh" = "en"
): { action: "new" | "update"; remoteTitle: string | null; findings: SecurityFinding[] } {
  if (forceNewPost || !postId) {
    return { action: "new", remoteTitle: null, findings: [] };
  }

  const pageMatch = site.pages.find((p) => p.cid === postId);
  if (pageMatch) {
    return {
      action: "update",
      remoteTitle: pageMatch.title,
      findings: [
        {
          severity: "block",
          ruleId: "POST_ID_IS_PAGE",
          message:
            lang === "zh"
              ? `危险：post_id='${postId}' 在线上对应独立页面「${pageMatch.title}」，禁止直接覆盖！请勾选“作为新文章发布”或修正 post_id。`
              : `Danger: post_id='${postId}' matches remote page "${pageMatch.title}". Overwriting pages is blocked; check "Publish as a new post" or fix post_id.`,
          line: 1,
          snippet: `post_id: '${postId}' -> page '${pageMatch.title}'`,
        },
      ],
    };
  }

  const postMatch = site.recentPosts.find((p) => p.cid === postId);
  if (postMatch) {
    const findings: SecurityFinding[] = [];
    const localLower = localTitle.trim().toLowerCase();
    const remoteLower = postMatch.title.trim().toLowerCase();
    if (
      remoteLower &&
      localLower !== remoteLower &&
      !remoteLower.includes(localLower) &&
      !localLower.includes(remoteLower)
    ) {
      findings.push({
        severity: "warn",
        ruleId: "POST_ID_TITLE_DIFF",
        message:
          lang === "zh"
            ? `将更新线上文章 #${postId}（原线上标题：「${postMatch.title}」），请确认不是误配旧 post_id。`
            : `Will update remote post #${postId} (remote title: "${postMatch.title}"). Confirm this is the intended post.`,
        line: 1,
        snippet: `local='${localTitle}' vs remote='${postMatch.title}'`,
      });
    }
    return { action: "update", remoteTitle: postMatch.title, findings };
  }

  return {
    action: "update",
    remoteTitle: null,
    findings: [
      {
        severity: "warn",
        ruleId: "POST_ID_NOT_FOUND",
        message:
          lang === "zh"
            ? `线上最近文章中未找到 post_id='${postId}'（可勾选“作为新文章发布”避免更新失败）。`
            : `post_id='${postId}' was not found in recent remote posts. Check "Publish as a new post" if it was deleted.`,
        line: 1,
        snippet: `post_id: '${postId}'`,
      },
    ],
  };
}

export function checkCategoriesWhitelist(categories: string[], site: SiteTaxonomy): string[] {
  if (site.categories.length === 0) return [];
  const allowed = new Set(site.categories);
  return categories.filter((c) => !allowed.has(c));
}
