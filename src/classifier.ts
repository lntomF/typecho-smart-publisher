import { extractPlainSummary } from "./markdown";
import type {
  CategoryScore,
  ClassificationResult,
  ParsedNote,
  SiteTaxonomy,
  TaxonomyConfig,
} from "./types";

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function classifyNote(
  note: ParsedNote,
  site: SiteTaxonomy,
  taxonomy: TaxonomyConfig,
  lang: "en" | "zh" = "en"
): ClassificationResult {
  const liveCats = site.categories.length > 0 ? site.categories : ["Uncategorized"];
  const scores: Record<string, number> = {};
  const reasonsMap: Record<string, string[]> = {};
  for (const cat of liveCats) {
    scores[cat] = 0;
    reasonsMap[cat] = [];
  }

  const pathLower = note.filePath.toLowerCase();
  const titleLower = note.title.toLowerCase();
  const headingsLower = Array.from(note.body.matchAll(/^#{1,3}\s+(.+)$/gm))
    .map((m) => m[1])
    .join(" ")
    .toLowerCase();
  const bodyLower = note.body.toLowerCase();

  for (const cat of note.existingCategories) {
    if (cat in scores) {
      scores[cat] += 6.0;
      reasonsMap[cat].push(
        lang === "zh" ? `Front-matter 已指定「${cat}」` : `Frontmatter specifies "${cat}"`
      );
    }
  }

  for (const [cat, cfg] of Object.entries(taxonomy.categories || {})) {
    if (!(cat in scores)) continue;
    for (const p of cfg.pathPatterns || []) {
      if (pathLower.includes(p.toLowerCase())) {
        scores[cat] += 5.0;
        reasonsMap[cat].push(lang === "zh" ? `路径命中「${p}」` : `path matched "${p}"`);
        break;
      }
    }
    for (const [kw, weight] of Object.entries(cfg.keywords || {})) {
      const kwLower = kw.toLowerCase();
      if (titleLower.includes(kwLower)) {
        scores[cat] += weight * 1.5;
        reasonsMap[cat].push(lang === "zh" ? `标题命中「${kw}」` : `title matched "${kw}"`);
      } else if (headingsLower.includes(kwLower)) {
        scores[cat] += weight * 1.1;
        reasonsMap[cat].push(lang === "zh" ? `章节命中「${kw}」` : `heading matched "${kw}"`);
      } else {
        const hits = bodyLower.match(new RegExp(escapeRegExp(kwLower), "g"))?.length || 0;
        if (hits > 0) {
          const capped = Math.min(hits, 4);
          scores[cat] += weight * (0.4 + 0.15 * capped);
          reasonsMap[cat].push(
            lang === "zh" ? `正文命中「${kw}」(${hits}次)` : `body matched "${kw}" (${hits}x)`
          );
        }
      }
    }
  }

  let suggestedNew: string | null = null;
  let suggestedNewReason: string | null = null;
  let bestTopicScore = 0;

  for (const [topicName, tCfg] of Object.entries(taxonomy.suggestedTopics || {})) {
    if (liveCats.includes(topicName)) continue;
    let tScore = 0;
    const tReasons: string[] = [];
    for (const p of tCfg.pathPatterns || []) {
      if (pathLower.includes(p.toLowerCase())) {
        tScore += 6.0;
        tReasons.push(lang === "zh" ? `路径命中「${p}」` : `path "${p}"`);
        break;
      }
    }
    for (const [kw, w] of Object.entries(tCfg.keywords || {})) {
      const kwLower = kw.toLowerCase();
      if (titleLower.includes(kwLower) || bodyLower.includes(kwLower)) {
        tScore += w;
        tReasons.push(kw);
      }
    }
    if (tScore >= 6.0 && tScore > bestTopicScore) {
      bestTopicScore = tScore;
      suggestedNew = topicName;
      suggestedNewReason = tReasons.slice(0, 3).join(", ");
    }
  }

  const sortedCats = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const [topCat, topScore] = sortedCats[0];

  let recommendedCategory: string;
  if (topScore <= 0) {
    const fallback = taxonomy.fallbackCategory || liveCats[liveCats.length - 1];
    const defaultCat = taxonomy.defaultCategory || topCat;
    if (suggestedNew && fallback in scores) {
      recommendedCategory = fallback;
      reasonsMap[fallback].push(
        lang === "zh"
          ? `内容偏向「${suggestedNew}」（站点暂无该分类），暂归入「${fallback}」`
          : `topic fits "${suggestedNew}" (not yet on site); mapped to "${fallback}"`
      );
    } else if (defaultCat in scores) {
      recommendedCategory = defaultCat;
      reasonsMap[defaultCat].push(
        lang === "zh" ? "归入默认常用分类" : "assigned default category"
      );
    } else {
      recommendedCategory = topCat;
    }
  } else if (
    suggestedNew &&
    bestTopicScore > topScore * 1.5 &&
    note.existingCategories.length === 0
  ) {
    const fallback = taxonomy.fallbackCategory || topCat;
    recommendedCategory = fallback in scores ? fallback : topCat;
    reasonsMap[recommendedCategory].push(
      lang === "zh"
        ? `内容偏向「${suggestedNew}」，暂归入「${recommendedCategory}」`
        : `topic fits "${suggestedNew}"; mapped to "${recommendedCategory}"`
    );
  } else {
    recommendedCategory = topCat;
  }

  const maxTags = Math.max(1, taxonomy.maxTags || 4);
  const combinedLower = `${note.filePath}\n${note.title}\n${note.body}`.toLowerCase();
  const siteTagSet = new Set(site.tags);
  const candidates: Array<{ score: number; tag: string }> = [];
  const seenTags = new Set<string>();

  for (const t of note.existingTags) {
    if (!seenTags.has(t)) {
      seenTags.add(t);
      candidates.push({ score: 100, tag: t });
    }
  }

  for (const rule of taxonomy.tagRules || []) {
    const tagName = (rule.tag || "").trim();
    if (!tagName || seenTags.has(tagName)) continue;
    const hits = (rule.patterns || []).filter((p) =>
      combinedLower.includes(String(p).toLowerCase())
    ).length;
    if (hits > 0) {
      seenTags.add(tagName);
      const bonus = siteTagSet.has(tagName) ? 10 : 0;
      candidates.push({ score: bonus + hits, tag: tagName });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const recommendedTags = candidates.slice(0, maxTags).map((c) => c.tag);
  if (recommendedTags.length === 0) {
    recommendedTags.push("notes");
  }

  const summary = extractPlainSummary(note.body, taxonomy.summaryMaxChars || 140);
  let suggestedSlug = note.existingSlug || "";
  if (!suggestedSlug) {
    const asciiWords = note.title.match(/[A-Za-z0-9]+/g) || [];
    if (asciiWords.join(" ").length >= 4) {
      suggestedSlug = asciiWords.slice(0, 6).join("-").toLowerCase();
    }
  }

  const categoryScores: CategoryScore[] = sortedCats.map(([category, score]) => ({
    category,
    score: Math.round(score * 100) / 100,
    reasons: (reasonsMap[category] || []).slice(0, 3),
  }));

  return {
    recommendedCategory,
    categoryScores,
    recommendedTags,
    suggestedNewCategory: suggestedNew,
    suggestedNewCategoryReason: suggestedNewReason,
    summary,
    suggestedSlug,
    reasons: (reasonsMap[recommendedCategory] || []).slice(0, 4),
  };
}
