import type { UiLanguage } from "./types";

export interface Messages {
  commandName: string;
  fileMenuTitle: string;
  ribbonTitle: string;
  openMarkdownFirst: string;
  configureSettingsFirst: string;
  preflightRunning: string;
  preflightFailed: string;
  modalTitle: string;
  verdictPass: string;
  verdictWarn: string;
  verdictBlock: string;
  actionNew: string;
  actionUpdate: (id: string) => string;
  labelTitle: string;
  labelCategory: string;
  autoClassifyHint: string;
  labelSlug: string;
  slugPlaceholder: string;
  labelTags: string;
  tagPlaceholder: string;
  siteTagsLabel: string;
  labelSummary: string;
  forceNewPostLabel: (id: string, remoteTitle: string | null) => string;
  preflightSectionTitle: string;
  imagesNone: string;
  imagesReady: (count: number) => string;
  imagesMissing: (count: number, missing: number) => string;
  duplicateNotice: (id: string) => string;
  btnCancel: string;
  btnSaveDraft: string;
  btnPublish: string;
  btnUpdatePublish: string;
  btnPublishing: string;
  titleRequired: string;
  publishSuccessNotice: (id: string, title: string) => string;
  publishFailedNotice: (err: string) => string;
  successHeading: string;
  successMeta: (action: string, id: string, status: string) => string;
  successCategories: (cats: string) => string;
  successTags: (tags: string) => string;
  successImagesAndFm: (count: number, wroteBack: boolean) => string;
  btnDone: string;
  settingsConnectionHeading: string;
  settingsSiteUrlName: string;
  settingsSiteUrlDesc: string;
  settingsXmlrpcUrlName: string;
  settingsXmlrpcUrlDesc: string;
  settingsUsernameName: string;
  settingsUsernameDesc: string;
  settingsPasswordName: string;
  settingsPasswordDesc: string;
  settingsTestConnName: string;
  settingsTestConnDesc: string;
  settingsTestConnBtn: string;
  settingsTestConnTesting: string;
  settingsTestConnOk: (cats: number, posts: number) => string;
  settingsTestConnFail: (err: string) => string;
  settingsWorkflowHeading: string;
  settingsLanguageName: string;
  settingsLanguageDesc: string;
  settingsWriteBackName: string;
  settingsWriteBackDesc: string;
  settingsAutoClassifyName: string;
  settingsAutoClassifyDesc: string;
  settingsTaxonomyHeading: string;
  settingsTaxonomyName: string;
  settingsTaxonomyDesc: string;
  settingsResetTaxonomyBtn: string;
  settingsTaxonomySaved: string;
  settingsTaxonomyInvalid: string;
  settingsTaxonomyReset: string;
}

const EN_MESSAGES: Messages = {
  commandName: "Preflight and publish current note to Typecho",
  fileMenuTitle: "Publish to Typecho...",
  ribbonTitle: "Typecho Smart Publisher",
  openMarkdownFirst: "Open a Markdown note before publishing.",
  configureSettingsFirst: "Please configure your Typecho XML-RPC URL, username, and password in plugin settings.",
  preflightRunning: "Running local classification, security scan, and preflight review...",
  preflightFailed: "Preflight failed",
  modalTitle: "Publish preflight",
  verdictPass: "Review passed",
  verdictWarn: "Warnings",
  verdictBlock: "Blocked",
  actionNew: "New post",
  actionUpdate: (id) => `Update #${id}`,
  labelTitle: "Post title",
  labelCategory: "Category (site whitelist)",
  autoClassifyHint: "Matched by: ",
  labelSlug: "Slug (optional)",
  slugPlaceholder: "Leave empty to let Typecho generate it",
  labelTags: "Tags",
  tagPlaceholder: "Type a tag and press Enter",
  siteTagsLabel: "Existing site tags: ",
  labelSummary: "Plain-text summary preview",
  forceNewPostLabel: (id, remoteTitle) =>
    `Ignore existing post_id #${id}${remoteTitle ? ` (remote: "${remoteTitle}")` : ""} and publish as a new post`,
  preflightSectionTitle: "Guardrails & independent review",
  imagesNone: "Local images: none to upload",
  imagesReady: (count) => `Local images: ${count} ready (will upload and rewrite outbound URLs)`,
  imagesMissing: (count, missing) => `Local images: ${count} found, ${missing} missing`,
  duplicateNotice: (id) => `Identical note content was already published as #${id}; confirm will re-sync cleanly.`,
  btnCancel: "Cancel",
  btnSaveDraft: "Save draft",
  btnPublish: "Confirm publish",
  btnUpdatePublish: "Confirm update",
  btnPublishing: "Publishing...",
  titleRequired: "Post title cannot be empty.",
  publishSuccessNotice: (id, title) => `Published (#${id}): ${title}`,
  publishFailedNotice: (err) => `Publish failed: ${err}`,
  successHeading: "Publish complete",
  successMeta: (action, id, status) => `Action: ${action} | post_id: #${id} | Status: ${status}`,
  successCategories: (cats) => `Categories: ${cats}`,
  successTags: (tags) => `Tags: ${tags}`,
  successImagesAndFm: (count, wroteBack) =>
    `Uploaded images: ${count} | Front-matter write-back: ${wroteBack ? "updated" : "skipped"}`,
  btnDone: "Done",
  settingsConnectionHeading: "Typecho XML-RPC connection",
  settingsSiteUrlName: "Blog site URL",
  settingsSiteUrlDesc: "Public base URL of your Typecho blog (for example https://example.com).",
  settingsXmlrpcUrlName: "XML-RPC endpoint URL",
  settingsXmlrpcUrlDesc: "Usually https://example.com/index.php/action/xmlrpc.",
  settingsUsernameName: "Username",
  settingsUsernameDesc: "Your Typecho account username.",
  settingsPasswordName: "Password",
  settingsPasswordDesc: "Stored locally in plugin data; never included in published notes or logs.",
  settingsTestConnName: "Test connection",
  settingsTestConnDesc: "Verify XML-RPC credentials and read categories from your Typecho site.",
  settingsTestConnBtn: "Test connection",
  settingsTestConnTesting: "Testing connection...",
  settingsTestConnOk: (cats, posts) => `Connected: found ${cats} categories and ${posts} recent posts.`,
  settingsTestConnFail: (err) => `Connection failed: ${err}`,
  settingsWorkflowHeading: "Classification & publishing workflow",
  settingsLanguageName: "Interface language",
  settingsLanguageDesc: "Choose Auto (follow Obsidian locale), English, or Simplified Chinese.",
  settingsWriteBackName: "Write back front-matter",
  settingsWriteBackDesc: "Update post_id, categories, tags, and status in the note header after publishing.",
  settingsAutoClassifyName: "Enable local auto-classification",
  settingsAutoClassifyDesc: "Recommend categories and tags locally using weighted path and keyword rules (no external AI).",
  settingsTaxonomyHeading: "Taxonomy rules",
  settingsTaxonomyName: "Classification rules JSON",
  settingsTaxonomyDesc: "Customize category path patterns, keyword weights, suggested topics, and tag rules.",
  settingsResetTaxonomyBtn: "Reset defaults",
  settingsTaxonomySaved: "Taxonomy rules saved.",
  settingsTaxonomyInvalid: "Invalid JSON format; changes were not saved.",
  settingsTaxonomyReset: "Taxonomy rules reset to defaults.",
};

const ZH_MESSAGES: Messages = {
  commandName: "智能预检并发布当前笔记到 Typecho",
  fileMenuTitle: "发布到 Typecho...",
  ribbonTitle: "Typecho 智能发布",
  openMarkdownFirst: "请先打开一篇 Markdown 笔记再发布。",
  configureSettingsFirst: "请先在插件设置中填写 Typecho XML-RPC 地址、用户名和密码。",
  preflightRunning: "正在进行本地分类、安全扫描与独立审查...",
  preflightFailed: "预检失败",
  modalTitle: "发布前智能预检",
  verdictPass: "审查通过",
  verdictWarn: "存在提醒",
  verdictBlock: "安全拦截",
  actionNew: "新建文章",
  actionUpdate: (id) => `更新文章 #${id}`,
  labelTitle: "文章标题",
  labelCategory: "博客分类（站点白名单）",
  autoClassifyHint: "自动归类依据：",
  labelSlug: "Slug（可选）",
  slugPlaceholder: "留空则由 Typecho 自动生成",
  labelTags: "文章标签",
  tagPlaceholder: "输入标签后按回车添加",
  siteTagsLabel: "站点已有标签：",
  labelSummary: "正文摘要预览",
  forceNewPostLabel: (id, remoteTitle) =>
    `忽略现有 post_id #${id}${remoteTitle ? `（线上：「${remoteTitle}」）` : ""}，改为作为新文章发布`,
  preflightSectionTitle: "护栏与独立审查结果",
  imagesNone: "本地图片：无待上传附件",
  imagesReady: (count) => `本地图片：检测到 ${count} 张（均存在，确认后自动上传并替换外链）`,
  imagesMissing: (count, missing) => `本地图片：检测到 ${count} 张，其中缺失 ${missing} 张`,
  duplicateNotice: (id) => `检测到完全相同的内容已发布过（#${id}），确认后将安全同步更新。`,
  btnCancel: "取消",
  btnSaveDraft: "存为草稿",
  btnPublish: "确认发布",
  btnUpdatePublish: "确认更新发布",
  btnPublishing: "发布中...",
  titleRequired: "文章标题不能为空。",
  publishSuccessNotice: (id, title) => `发布成功（#${id}）：${title}`,
  publishFailedNotice: (err) => `发布失败：${err}`,
  successHeading: "发布完成",
  successMeta: (action, id, status) => `执行动作：${action} | post_id: #${id} | 状态：${status}`,
  successCategories: (cats) => `分类：${cats}`,
  successTags: (tags) => `标签：${tags}`,
  successImagesAndFm: (count, wroteBack) =>
    `上传本地图片：${count} 张 | Front-matter 回写：${wroteBack ? "已更新" : "未写入"}`,
  btnDone: "完成",
  settingsConnectionHeading: "Typecho XML-RPC 连接配置",
  settingsSiteUrlName: "博客站点地址",
  settingsSiteUrlDesc: "Typecho 站点首页地址（例如 https://example.com）。",
  settingsXmlrpcUrlName: "XML-RPC 接口地址",
  settingsXmlrpcUrlDesc: "通常为 https://example.com/index.php/action/xmlrpc。",
  settingsUsernameName: "用户名",
  settingsUsernameDesc: "Typecho 后台登录用户名。",
  settingsPasswordName: "密码",
  settingsPasswordDesc: "仅保存在本地插件配置中，不会写入笔记或外发。",
  settingsTestConnName: "测试连接",
  settingsTestConnDesc: "校验 XML-RPC 凭据并读取站点现有分类与最近文章。",
  settingsTestConnBtn: "测试连接",
  settingsTestConnTesting: "正在测试连接...",
  settingsTestConnOk: (cats, posts) => `连接成功：读取到 ${cats} 个分类、${posts} 篇最近文章。`,
  settingsTestConnFail: (err) => `连接失败：${err}`,
  settingsWorkflowHeading: "分类与发布行为",
  settingsLanguageName: "界面语言",
  settingsLanguageDesc: "选择自动跟随 Obsidian 语言、English 或简体中文。",
  settingsWriteBackName: "发布后自动回写 Front-matter",
  settingsWriteBackDesc: "自动把 post_id、categories、tags、status 写回当前笔记头部，防止重复发帖。",
  settingsAutoClassifyName: "开启本地智能分类与标签推荐",
  settingsAutoClassifyDesc: "纯本地路径与关键词加权计算推荐分类和标签（不调用任何外部大模型）。",
  settingsTaxonomyHeading: "分类与标签规则",
  settingsTaxonomyName: "分类规则 JSON",
  settingsTaxonomyDesc: "自定义各分类的路径规则、关键词权重、候选新主题及标签规则。",
  settingsResetTaxonomyBtn: "恢复默认",
  settingsTaxonomySaved: "分类规则已保存。",
  settingsTaxonomyInvalid: "JSON 格式有误，未保存更改。",
  settingsTaxonomyReset: "分类规则已恢复默认值。",
};

export function resolveLanguage(pref: UiLanguage, localeHint?: string): "en" | "zh" {
  if (pref === "en" || pref === "zh") {
    return pref;
  }
  const loc = (localeHint || "").toLowerCase();
  if (loc.startsWith("zh")) {
    return "zh";
  }
  return "en";
}

export function getMessages(lang: "en" | "zh"): Messages {
  return lang === "zh" ? ZH_MESSAGES : EN_MESSAGES;
}
