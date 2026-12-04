# GitHub & Obsidian Community Plugin 发布清单

## 1. 需要你补充截图的 4 个位置

请用一篇**公开无敏感信息的示例文章**（例如测试标题和示例站点截图，注意打码或使用非敏感内容）截图，保存为以下 4 个文件名放到 `docs/images/` 目录下：

| 文件路径 | 截图内容 | 隐私注意 |
| :--- | :--- | :--- |
| `docs/images/preflight-modal.png` | 正常文章弹出「Publish preflight / 发布前智能预检」弹窗的全貌（显示推荐分类、标签胶囊、审查通过绿灯） | 不要露出私人笔记目录名或私密草稿内容 |
| `docs/images/security-guard.png` | 故意在测试草稿里放一个假的 `sk-test1234567890abcdef` 或测试触发「拦截（Blocked）」的弹窗截图 | 必须使用假 Key / 示例文本，勿用真密钥 |
| `docs/images/publish-success.png` | 发布成功页面 + 笔记头部自动回写好 `post_id`、`categories`、`tags` 的截图 | 如果链接带真实域名且不想公开，记得打码 |
| `docs/images/settings.png` | 插件设置页截图（展示站点地址、测试连接按钮、分类规则 JSON） | 密码框默认已遮罩，域名如不想公开请打码 |

*(小提示：补好图片后，把本地测试版本替换为 `e:\Github Project\typecho-smart-publisher` 编译出来的 `main.js`、`manifest.json`、`styles.css` 就可以直接截图。)*

---

## 2. 推送到 GitHub 并触发自动 Release

1. 登录 GitHub（账号 `lntomF`），点击右上角 **+ → New repository**：
   - Repository name 填：`typecho-smart-publisher`
   - 选 **Public**，**不要勾选** Add README / .gitignore / License（本地已全部准备好）。
2. 在 `e:\Github Project\typecho-smart-publisher` 目录下执行（如果已经放好了 4 张截图，先 `git add docs/images && git commit -m "docs: add plugin screenshots"`）：
   ```bash
   git push -u origin main
   git tag 1.0.0
   git push origin 1.0.0
   ```
   推送 `1.0.0` Tag（注意：**不带 `v` 前缀**，必须和 `manifest.json` 里的 `1.0.0` 完全一致）后，`.github/workflows/release.yml` 会自动运行测试、编译并发布 GitHub Release（自动上传 `main.js`、`manifest.json`、`styles.css`）。

---

## 3. 提交到 Obsidian 官方插件社区 (`obsidianmd/obsidian-releases`)

1. 打开 [obsidianmd/obsidian-releases](https://github.com/obsidianmd/obsidian-releases) 点击右上角 **Fork** 到你的账号下。
2. 编辑你 Fork 仓库里的 `community-plugins.json`，**按 `id` 字母顺序**找到 `t` 开头的位置插入以下 JSON（注意上一项末尾加英文逗号 `,`）：
   ```json
   {
     "id": "typecho-smart-publisher",
     "name": "Typecho Smart Publisher",
     "author": "lntomF",
     "description": "Publish notes to Typecho via XML-RPC with local auto-classification, secret scanning, page-overwrite protection, and automatic image upload.",
     "repo": "lntomF/typecho-smart-publisher"
   }
   ```
3. 提交一个 Pull Request 到 `obsidianmd/obsidian-releases`：
   - PR 模板里确认：已含 `README.md`、`LICENSE`、`manifest.json`、`versions.json`，GitHub Release `1.0.0` 已附带 `main.js`、`manifest.json`、`styles.css` 三个文件，且未设置默认快捷键。
   - 提交后关注 PR 下方的官方自动检查机器人提示，全部绿灯后等待官方团队人工审核合并（通常 1~4 周）。
