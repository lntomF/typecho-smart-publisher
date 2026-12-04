import { MarkdownView, Notice, Plugin, TFile, arrayBufferToBase64, requestUrl } from "obsidian";
import { classifyNote } from "./classifier";
import { checkPostIdGuard, scanSecretsAndPrivacy } from "./guardrails";
import { getMessages, resolveLanguage } from "./i18n";
import {
  asStringList,
  extractImageRefs,
  extractTitleFallback,
  guessMimeType,
  rewriteOutboundImages,
  simpleContentHash,
  stripFrontmatter,
} from "./markdown";
import { PublishConfirmModal, type PublishConfirmPayload, type PublishSuccessInfo } from "./modal";
import { reviewPreflight } from "./reviewer";
import { TypechoSmartPublisherSettingTab } from "./settings";
import {
  DEFAULT_SETTINGS,
  DEFAULT_TAXONOMY,
  type ImageRef,
  type ParsedNote,
  type PluginSettings,
  type PreflightResult,
  type TaxonomyConfig,
} from "./types";
import { TypechoXmlRpcClient } from "./xmlrpc";

function toScalarString(val: unknown): string {
  if (typeof val === "string") return val;
  if (typeof val === "number" || typeof val === "boolean") return String(val);
  return "";
}

export default class TypechoSmartPublisherPlugin extends Plugin {
  settings: PluginSettings = { ...DEFAULT_SETTINGS };

  async onload(): Promise<void> {
    await this.loadSettings();
    const msg = getMessages(this.getActiveLang());

    this.addRibbonIcon("send", msg.ribbonTitle, () => {
      void this.triggerPublishCurrent();
    });

    this.addCommand({
      id: "publish-current-note",
      name: msg.commandName,
      callback: () => {
        void this.triggerPublishCurrent();
      },
    });

    this.registerEvent(
      this.app.workspace.on("file-menu", (menu, file) => {
        if (file instanceof TFile && file.extension === "md") {
          menu.addItem((item) => {
            item
              .setTitle(getMessages(this.getActiveLang()).fileMenuTitle)
              .setIcon("send")
              .onClick(() => {
                void this.prepareAndOpen(file);
              });
          });
        }
      })
    );

    this.addSettingTab(new TypechoSmartPublisherSettingTab(this.app, this));
  }

  getActiveLang(): "en" | "zh" {
    const momentLocale = (
      window as unknown as { moment?: { locale?: () => string } }
    ).moment?.locale?.();
    return resolveLanguage(this.settings.language, momentLocale || navigator.language);
  }

  async loadSettings(): Promise<void> {
    const raw: unknown = await this.loadData();
    const saved =
      raw && typeof raw === "object" ? (raw as Partial<PluginSettings>) : {};
    this.settings = { ...DEFAULT_SETTINGS, ...saved };
    if (!this.settings.publishLedger) {
      this.settings.publishLedger = {};
    }
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  createClient(): TypechoXmlRpcClient {
    const xmlrpcUrl =
      this.settings.xmlrpcUrl.trim() ||
      (this.settings.siteUrl
        ? `${this.settings.siteUrl.replace(/\/+$/, "")}/index.php/action/xmlrpc`
        : "");
    const siteUrl =
      this.settings.siteUrl.trim() ||
      xmlrpcUrl.replace(/\/index\.php\/action\/xmlrpc\/?$/i, "").replace(/\/+$/, "");

    return new TypechoXmlRpcClient(
      siteUrl,
      xmlrpcUrl,
      this.settings.username,
      this.settings.password,
      async (req) => {
        const res = await requestUrl({
          url: req.url,
          method: req.method,
          headers: req.headers,
          body: req.body,
          throw: false,
        });
        return { status: res.status, text: res.text };
      }
    );
  }

  private getTaxonomyConfig(): TaxonomyConfig {
    try {
      const parsed: unknown = JSON.parse(this.settings.taxonomyJson);
      if (
        parsed &&
        typeof parsed === "object" &&
        "categories" in parsed &&
        parsed.categories
      ) {
        return parsed as TaxonomyConfig;
      }
    } catch {
      // fallback to default taxonomy
    }
    return DEFAULT_TAXONOMY;
  }

  private resolveNoteImages(images: ImageRef[], notePath: string): ImageRef[] {
    const noteDir = notePath.includes("/") ? notePath.slice(0, notePath.lastIndexOf("/")) : "";
    return images.map((img) => {
      let targetFile = this.app.metadataCache.getFirstLinkpathDest(img.decodedTarget, notePath);
      if (!targetFile && noteDir) {
        const relCandidate = `${noteDir}/${img.decodedTarget.replace(/^\.\//, "")}`;
        const abs = this.app.vault.getAbstractFileByPath(relCandidate);
        if (abs instanceof TFile) {
          targetFile = abs;
        }
      } else if (!targetFile) {
        const abs = this.app.vault.getAbstractFileByPath(img.decodedTarget.replace(/^\.\//, ""));
        if (abs instanceof TFile) {
          targetFile = abs;
        }
      }
      if (targetFile instanceof TFile) {
        return {
          ...img,
          exists: true,
          resolvedVaultPath: targetFile.path,
        };
      }
      return img;
    });
  }

  private parseVaultNote(file: TFile, rawText: string): ParsedNote {
    const cache = this.app.metadataCache.getFileCache(file);
    const fm: Record<string, unknown> = cache?.frontmatter
      ? { ...cache.frontmatter }
      : {};
    const body = stripFrontmatter(rawText);

    const title =
      toScalarString(fm.title).trim() || extractTitleFallback(body, file.basename);
    const rawPid = toScalarString(fm.post_id).trim();
    const postId = rawPid || null;

    const extractedImages = this.resolveNoteImages(extractImageRefs(body), file.path);

    const statusStr = toScalarString(fm.status).trim();
    const slugStr = toScalarString(fm.slug).trim();

    return {
      filePath: file.path,
      title,
      body,
      postId,
      existingCategories: asStringList(fm.categories),
      existingTags: asStringList(fm.tags),
      existingStatus: statusStr || null,
      existingSlug: slugStr || null,
      images: extractedImages,
      contentHash: simpleContentHash(rawText),
    };
  }

  private async triggerPublishCurrent(): Promise<void> {
    const lang = this.getActiveLang();
    const msg = getMessages(lang);
    const file = this.app.workspace.getActiveFile();
    if (!file || file.extension !== "md") {
      new Notice(msg.openMarkdownFirst);
      return;
    }
    const activeView = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (activeView && activeView.file && activeView.file.path === file.path) {
      await activeView.save();
    }
    await this.prepareAndOpen(file);
  }

  private async prepareAndOpen(file: TFile): Promise<void> {
    const lang = this.getActiveLang();
    const msg = getMessages(lang);

    if (
      (!this.settings.xmlrpcUrl.trim() && !this.settings.siteUrl.trim()) ||
      !this.settings.username.trim() ||
      !this.settings.password
    ) {
      new Notice(msg.configureSettingsFirst, 6000);
      return;
    }

    const loading = new Notice(msg.preflightRunning, 5000);
    try {
      const client = this.createClient();
      const [rawText, site] = await Promise.all([
        this.app.vault.read(file),
        client.fetchSiteTaxonomy(),
      ]);
      loading.hide();

      const note = this.parseVaultNote(file, rawText);
      const taxonomy = this.getTaxonomyConfig();
      const classification = this.settings.enableAutoClassify
        ? classifyNote(note, site, taxonomy, lang)
        : {
            recommendedCategory:
              note.existingCategories[0] && site.categories.includes(note.existingCategories[0])
                ? note.existingCategories[0]
                : site.categories[0] || "Uncategorized",
            categoryScores: [],
            recommendedTags: note.existingTags.length > 0 ? note.existingTags : ["notes"],
            suggestedNewCategory: null,
            suggestedNewCategoryReason: null,
            summary: "",
            suggestedSlug: note.existingSlug || "",
            reasons: [],
          };

      const secFindings = scanSecretsAndPrivacy(note.body, lang);
      const pidGuard = checkPostIdGuard(note.postId, note.title, site, false, lang);
      const allFindings = [...secFindings, ...pidGuard.findings];

      const review = reviewPreflight({
        note,
        site,
        title: note.title,
        categories: [classification.recommendedCategory],
        classification,
        securityFindings: allFindings,
        lang,
      });

      const existingLedger = this.settings.publishLedger[file.path] || null;
      const duplicateAlreadyPublished =
        existingLedger && existingLedger.contentHash === note.contentHash ? existingLedger : null;

      const preflight: PreflightResult = {
        note,
        site,
        action: pidGuard.action,
        postId: note.postId,
        remotePostTitle: pidGuard.remoteTitle,
        classification,
        securityFindings: allFindings,
        review,
        duplicateAlreadyPublished,
      };

      new PublishConfirmModal(this.app, preflight, msg, lang, async (payload) =>
        this.executePublish(file, preflight, client, payload)
      ).open();
    } catch (err) {
      loading.hide();
      const errText = err instanceof Error ? err.message : String(err);
      new Notice(`${msg.preflightFailed}: ${errText}`, 6000);
    }
  }

  private async executePublish(
    file: TFile,
    preflight: PreflightResult,
    client: TypechoXmlRpcClient,
    payload: PublishConfirmPayload
  ): Promise<PublishSuccessInfo> {
    const lang = this.getActiveLang();
    const pidGuard = checkPostIdGuard(
      preflight.note.postId,
      payload.title,
      preflight.site,
      payload.forceNewPost,
      lang
    );
    const secFindings = scanSecretsAndPrivacy(preflight.note.body, lang);
    const finalReview = reviewPreflight({
      note: preflight.note,
      site: preflight.site,
      title: payload.title,
      categories: payload.categories,
      classification: null,
      securityFindings: [...secFindings, ...pidGuard.findings],
      lang,
    });
    if (finalReview.verdict === "block") {
      throw new Error(finalReview.blockingIssues.join("; "));
    }

    const urlMap: Record<string, string> = {};
    let uploadedCount = 0;
    for (const img of preflight.note.images) {
      if (!img.exists || !img.resolvedVaultPath) continue;
      const imgFile = this.app.vault.getAbstractFileByPath(img.resolvedVaultPath);
      if (!(imgFile instanceof TFile)) continue;
      const binary = await this.app.vault.readBinary(imgFile);
      const b64 = arrayBufferToBase64(binary);
      const remoteUrl = await client.uploadMedia(
        imgFile.name,
        b64,
        guessMimeType(imgFile.name)
      );
      urlMap[img.rawSyntax] = remoteUrl;
      uploadedCount += 1;
    }

    const outboundBody = rewriteOutboundImages(preflight.note.body, urlMap);
    const isPublish = payload.status === "publish";
    let postId: string;
    let liveUrl: string;
    let actionExecuted: "created" | "updated";

    if (pidGuard.action === "update" && preflight.note.postId) {
      postId = preflight.note.postId;
      liveUrl = await client.editPost({
        postId,
        title: payload.title,
        markdownBody: outboundBody,
        categories: payload.categories,
        tags: payload.tags,
        slug: payload.slug,
        publish: isPublish,
      });
      actionExecuted = "updated";
    } else {
      const created = await client.createPost({
        title: payload.title,
        markdownBody: outboundBody,
        categories: payload.categories,
        tags: payload.tags,
        slug: payload.slug,
        publish: isPublish,
      });
      postId = created.postId;
      liveUrl = created.liveUrl;
      actionExecuted = "created";
    }

    let wroteBack = false;
    if (this.settings.writeBackFrontmatter) {
      await this.app.fileManager.processFrontMatter(
        file,
        (fm: Record<string, unknown>) => {
          fm.title = payload.title;
          fm.categories = payload.categories;
          fm.tags = payload.tags;
          fm.post_id = postId;
          fm.status = payload.status;
          if (payload.slug) {
            fm.slug = payload.slug;
          }
        }
      );
      wroteBack = true;
    }

    const updatedRaw = await this.app.vault.read(file);
    this.settings.publishLedger[file.path] = {
      postId,
      contentHash: simpleContentHash(updatedRaw),
      title: payload.title,
      status: payload.status,
      liveUrl,
      updatedAt: new Date().toISOString(),
    };
    await this.saveSettings();

    return {
      postId,
      actionExecuted,
      status: payload.status,
      title: payload.title,
      categories: payload.categories,
      tags: payload.tags,
      uploadedImagesCount: uploadedCount,
      liveUrl,
      wroteBackFrontmatter: wroteBack,
    };
  }
}
