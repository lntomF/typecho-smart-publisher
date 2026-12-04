import { checkCategoriesWhitelist } from "./guardrails";
import { countCodeFences } from "./markdown";
import type {
  ClassificationResult,
  ParsedNote,
  ReviewVerdict,
  SecurityFinding,
  SiteTaxonomy,
} from "./types";

export function reviewPreflight(params: {
  note: ParsedNote;
  site: SiteTaxonomy;
  title: string;
  categories: string[];
  classification: ClassificationResult | null;
  securityFindings: SecurityFinding[];
  lang?: "en" | "zh";
}): ReviewVerdict {
  const lang = params.lang || "en";
  const blockingIssues: string[] = [];
  const warnings: string[] = [];
  const checklist: string[] = [];

  const cleanTitle = params.title.trim();
  if (!cleanTitle) {
    blockingIssues.push(lang === "zh" ? "文章标题不能为空。" : "Post title cannot be empty.");
  } else if (cleanTitle.length > 120) {
    warnings.push(
      lang === "zh"
        ? "文章标题超过 120 字符，建议精简。"
        : "Post title exceeds 120 characters; consider shortening it."
    );
  } else {
    checklist.push(lang === "zh" ? "标题格式合法" : "Title format valid");
  }

  if (!params.note.body.trim()) {
    blockingIssues.push(
      lang === "zh" ? "文章正文为空，无法发布空文章。" : "Post body is empty."
    );
  } else {
    checklist.push(lang === "zh" ? "正文内容非空" : "Post body non-empty");
  }

  const invalidCats = checkCategoriesWhitelist(params.categories, params.site);
  if (params.categories.length === 0) {
    blockingIssues.push(
      lang === "zh" ? "至少需要选择 1 个博客分类。" : "At least one category must be selected."
    );
  } else if (invalidCats.length > 0) {
    blockingIssues.push(
      lang === "zh"
        ? `分类 ${invalidCats.join(", ")} 不在站点分类白名单内。`
        : `Category ${invalidCats.join(", ")} is not in the site category whitelist.`
    );
  } else {
    checklist.push(
      lang === "zh"
        ? `分类命中站点白名单：${params.categories.join(", ")}`
        : `Category matches site whitelist: ${params.categories.join(", ")}`
    );
  }

  const blockSec = params.securityFindings.filter((f) => f.severity === "block");
  const warnSec = params.securityFindings.filter((f) => f.severity === "warn");

  for (const f of blockSec) {
    const loc =
      lang === "zh"
        ? f.line
          ? `第 ${f.line} 行`
          : "元数据"
        : f.line
        ? `Line ${f.line}`
        : "Metadata";
    blockingIssues.push(`[${f.ruleId}] ${loc}: ${f.message}`);
  }
  for (const f of warnSec) {
    const loc =
      lang === "zh"
        ? f.line
          ? `第 ${f.line} 行`
          : "元数据"
        : f.line
        ? `Line ${f.line}`
        : "Metadata";
    warnings.push(`[${f.ruleId}] ${loc}: ${f.message}`);
  }
  if (blockSec.length === 0) {
    checklist.push(
      lang === "zh" ? "密钥与隐私安全扫描通过" : "Secret and privacy scan passed"
    );
  }

  const missingImgs = params.note.images.filter((i) => !i.exists);
  if (missingImgs.length > 0) {
    const names = missingImgs.map((i) => i.rawTarget).join(", ");
    blockingIssues.push(
      lang === "zh"
        ? `存在缺失的本地图片附件（无法上传）：${names}`
        : `Missing local image attachments: ${names}`
    );
  } else if (params.note.images.length > 0) {
    checklist.push(
      lang === "zh"
        ? `已确认 ${params.note.images.length} 张本地图片附件完整存在`
        : `Verified ${params.note.images.length} local image attachments`
    );
  } else {
    checklist.push(lang === "zh" ? "无待上传本地图片" : "No local images pending upload");
  }

  const fenceCount = countCodeFences(params.note.body);
  if (fenceCount % 2 !== 0) {
    warnings.push(
      lang === "zh"
        ? `检测到未闭合的 Markdown 代码块（\`\`\` 出现 ${fenceCount} 次，为奇数）。`
        : `Detected unclosed Markdown code fence (\`\`\` appeared ${fenceCount} times).`
    );
  } else {
    checklist.push(lang === "zh" ? "Markdown 代码块闭合正常" : "Markdown code fences balanced");
  }

  if (params.classification?.suggestedNewCategory) {
    warnings.push(
      lang === "zh"
        ? `内容更偏向「${params.classification.suggestedNewCategory}」（${params.classification.suggestedNewCategoryReason}），但站点暂无该分类；当前已归入白名单分类。`
        : `Content matches "${params.classification.suggestedNewCategory}" (${params.classification.suggestedNewCategoryReason}), which is not yet on the site; mapped to whitelist category.`
    );
  }

  const verdict =
    blockingIssues.length > 0 ? "block" : warnings.length > 0 ? "warn" : "pass";

  return {
    verdict,
    blockingIssues,
    warnings,
    checklist,
  };
}
