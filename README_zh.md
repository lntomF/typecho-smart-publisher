# Typecho Smart Publisher

[English](README.md)

基于 Typecho XML-RPC 的 Obsidian 智能发布插件：**零外部大模型 API、零本地后端依赖、跨全平台（Windows / macOS / Linux / iOS / iPadOS / Android）**。集成本地确定性自动分类、密钥隐私扫描、防误覆盖独立页面护栏、本地图片自动上传与 Front-matter 安全回写。

---

## 核心特性

- **纯前端全平台支持**：完全使用 TypeScript + Obsidian 官方 `requestUrl` 与 `processFrontMatter` API 实现（`isDesktopOnly: false`），无需运行任何外部 Python/Node 服务，手机和 iPad 也能直接发布。
- **零大模型确定性分类与打标**：纯本地按目录路径、标题、章节与正文关键词权重计算推荐分类与标签（规则可在设置页直接自定义 JSON），并严格对齐 Typecho 线上已有分类白名单，避免未知分类被静默丢入默认分组。
- **密钥与隐私拦截护栏**：发布前自动扫描 API Key（`sk-...`、`AIza...`、`ghp_...`、`AKIA...`）、私钥片段、明文密码赋值、内网 IP 与本机绝对路径，命中高危敏感信息直接拦截发布。
- **防误覆盖独立页面保护**：预检时自动拉取站点页面（`wp.getPages`）与最近文章（`metaWeblog.getRecentPosts`），若本地 `post_id` 误指向线上独立页面（例如 *About* 页），直接拦截并提示改用新文章发布。
- **独立预检审查**：发布前统一核对标题、正文非空、缺失本地图片、未闭合 Markdown 代码块（`` ``` `` 成对检查）及站点白名单。
- **本地图片自动上传 & 回写**：同时兼容标准 Markdown 图片 `![](...)` 与 Obsidian 双链 `![[...]]`，确认后自动上传至 Typecho 并仅在发往线上博客的副本中替换为远程图片地址（不破坏本地笔记里的相对路径），随后通过官方 `processFrontMatter` 将 `post_id`、`categories`、`tags`、`status` 安全回写到笔记头部。

---

## 界面截图

> 提交 Obsidian 官方插件社区前，请按 `docs/PUBLISHING_GUIDE.md` 补齐以下 4 张截图到 `docs/images/`（注意遮挡真实域名与密码）：

1. **发布前智能预检弹窗**（`docs/images/preflight-modal.png`）

   ![发布前智能预检弹窗](docs/images/preflight-modal.png)

2. **安全护栏 / 防覆盖拦截提示**（`docs/images/security-guard.png`）

   ![安全护栏拦截提示](docs/images/security-guard.png)

3. **发布完成与 Front-matter 自动回写**（`docs/images/publish-success.png`）

   ![发布完成与 Front-matter 回写](docs/images/publish-success.png)

4. **插件设置界面**（`docs/images/settings.png`）

   ![插件设置界面](docs/images/settings.png)

---

## 快速开始

1. 在 Obsidian **设置 → Typecho Smart Publisher** 中填写你的博客站点地址、XML-RPC 接口地址（通常为 `https://你的域名/index.php/action/xmlrpc`）、用户名与密码，并点击 **测试连接** 验证。
2. 打开任意 Markdown 笔记，点击左侧栏发送图标、在文件列表右键选择「发布到 Typecho...」，或在命令面板运行 **智能预检并发布当前笔记到 Typecho**（可在 **设置 → 快捷键** 中自行绑定常用快捷键）。
3. 在预检弹窗中核对推荐分类、标签与审查状态后，点击 **确认发布** 或 **存为草稿** 即可。

---

## 开源协议

[MIT](LICENSE)
