export interface TaxonomyCategoryRule {
  pathPatterns: string[];
  keywords: Record<string, number>;
}

export interface TaxonomyTagRule {
  tag: string;
  patterns: string[];
}

export interface TaxonomyConfig {
  defaultCategory: string;
  fallbackCategory: string;
  maxTags: number;
  summaryMaxChars: number;
  categories: Record<string, TaxonomyCategoryRule>;
  suggestedTopics: Record<string, TaxonomyCategoryRule>;
  tagRules: TaxonomyTagRule[];
}

export interface PublishLedgerEntry {
  postId: string;
  contentHash: string;
  title: string;
  status: "publish" | "draft";
  liveUrl: string;
  updatedAt: string;
}

export type UiLanguage = "auto" | "en" | "zh";

export interface PluginSettings {
  siteUrl: string;
  xmlrpcUrl: string;
  username: string;
  password: string;
  language: UiLanguage;
  writeBackFrontmatter: boolean;
  enableAutoClassify: boolean;
  taxonomyJson: string;
  publishLedger: Record<string, PublishLedgerEntry>;
}

export const DEFAULT_TAXONOMY: TaxonomyConfig = {
  defaultCategory: "Notes",
  fallbackCategory: "Uncategorized",
  maxTags: 4,
  summaryMaxChars: 140,
  categories: {
    Engineering: {
      pathPatterns: ["engineering", "dev", "backend", "frontend", "embedded", "systems"],
      keywords: {
        TypeScript: 3.5,
        Python: 3.0,
        Architecture: 3.5,
        API: 3.0,
        Database: 3.0,
        SQLite: 3.0,
        Docker: 3.0,
        Linux: 3.0,
        Performance: 2.5,
        Debugging: 2.5,
        Algorithm: 2.5,
        Testing: 2.5,
        工程: 3.5,
        架构: 3.5,
        开发: 3.0,
        接口: 2.5,
        数据库: 3.0,
        调试: 2.5,
      },
    },
    Tools: {
      pathPatterns: ["tools", "plugins", "automation", "workflow", "scripts", "blog"],
      keywords: {
        Obsidian: 3.5,
        Typecho: 4.0,
        "XML-RPC": 4.0,
        Plugin: 3.5,
        Automation: 3.5,
        Workflow: 3.0,
        CLI: 3.0,
        Markdown: 2.5,
        Productivity: 3.0,
        工具: 3.5,
        插件: 3.5,
        自动化: 3.5,
        效率: 3.0,
        博客: 3.0,
        工作流: 3.0,
      },
    },
    Notes: {
      pathPatterns: ["notes", "reading", "study", "journal", "ideas"],
      keywords: {
        Summary: 3.0,
        Review: 2.5,
        Guide: 2.5,
        Learning: 3.0,
        Reference: 2.5,
        笔记: 3.5,
        总结: 3.0,
        指南: 2.5,
        学习: 3.0,
        复盘: 2.5,
      },
    },
  },
  suggestedTopics: {
    "AI & Agents": {
      pathPatterns: ["ai", "agents", "rag", "llm"],
      keywords: {
        Agent: 4.0,
        LLM: 4.0,
        RAG: 4.0,
        Prompt: 3.5,
        Evaluation: 3.0,
        Guardrails: 3.5,
      },
    },
    DevOps: {
      pathPatterns: ["devops", "server", "infra", "network"],
      keywords: {
        Nginx: 3.5,
        Cloudflare: 3.5,
        CI: 3.0,
        Kubernetes: 4.0,
        Deploy: 3.0,
        TLS: 3.0,
      },
    },
  },
  tagRules: [
    { tag: "notes", patterns: ["note", "notes", "summary", "guide", "笔记", "总结", "指南"] },
    { tag: "tutorial", patterns: ["tutorial", "walkthrough", "how to", "教程", "实战"] },
    { tag: "tools", patterns: ["tool", "plugin", "workflow", "cli", "工具", "插件", "效率"] },
    { tag: "engineering", patterns: ["architecture", "api", "system", "debug", "架构", "工程", "开发"] },
    { tag: "python", patterns: ["python", "pytest", "fastapi"] },
    { tag: "typescript", patterns: ["typescript", "esbuild", "javascript"] },
    { tag: "docker", patterns: ["docker", "container", "容器"] },
    { tag: "markdown", patterns: ["markdown", "obsidian", "typecho"] },
  ],
};

export const DEFAULT_SETTINGS: PluginSettings = {
  siteUrl: "",
  xmlrpcUrl: "",
  username: "",
  password: "",
  language: "auto",
  writeBackFrontmatter: true,
  enableAutoClassify: true,
  taxonomyJson: JSON.stringify(DEFAULT_TAXONOMY, null, 2),
  publishLedger: {},
};

export interface ImageRef {
  rawSyntax: string;
  rawTarget: string;
  decodedTarget: string;
  filename: string;
  exists: boolean;
  isWikilink: boolean;
  resolvedVaultPath: string | null;
}

export interface ParsedNote {
  filePath: string;
  title: string;
  body: string;
  postId: string | null;
  existingCategories: string[];
  existingTags: string[];
  existingStatus: string | null;
  existingSlug: string | null;
  images: ImageRef[];
  contentHash: string;
}

export interface RemotePostSummary {
  cid: string;
  title: string;
  slug: string | null;
  postType: "post" | "page";
  status: string;
  categories: string[];
  tags: string[];
}

export interface SiteTaxonomy {
  categories: string[];
  tags: string[];
  recentPosts: RemotePostSummary[];
  pages: RemotePostSummary[];
}

export interface CategoryScore {
  category: string;
  score: number;
  reasons: string[];
}

export interface ClassificationResult {
  recommendedCategory: string;
  categoryScores: CategoryScore[];
  recommendedTags: string[];
  suggestedNewCategory: string | null;
  suggestedNewCategoryReason: string | null;
  summary: string;
  suggestedSlug: string;
  reasons: string[];
}

export interface SecurityFinding {
  severity: "block" | "warn";
  ruleId: string;
  message: string;
  line: number;
  snippet: string;
}

export interface ReviewVerdict {
  verdict: "pass" | "warn" | "block";
  blockingIssues: string[];
  warnings: string[];
  checklist: string[];
}

export interface PreflightResult {
  note: ParsedNote;
  site: SiteTaxonomy;
  action: "new" | "update";
  postId: string | null;
  remotePostTitle: string | null;
  classification: ClassificationResult;
  securityFindings: SecurityFinding[];
  review: ReviewVerdict;
  duplicateAlreadyPublished: PublishLedgerEntry | null;
}
