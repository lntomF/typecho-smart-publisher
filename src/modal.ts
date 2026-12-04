import { App, Modal, Notice } from "obsidian";
import type { Messages } from "./i18n";
import { checkPostIdGuard } from "./guardrails";
import { reviewPreflight } from "./reviewer";
import type { PreflightResult } from "./types";

export interface PublishConfirmPayload {
  title: string;
  categories: string[];
  tags: string[];
  slug: string | null;
  status: "publish" | "draft";
  forceNewPost: boolean;
}

export interface PublishSuccessInfo {
  postId: string;
  actionExecuted: "created" | "updated";
  status: "publish" | "draft";
  title: string;
  categories: string[];
  tags: string[];
  uploadedImagesCount: number;
  liveUrl: string;
  wroteBackFrontmatter: boolean;
}

export class PublishConfirmModal extends Modal {
  private titleValue: string;
  private selectedCategory: string;
  private tags: string[];
  private slugValue: string;
  private forceNewPost = false;
  private submitting = false;

  constructor(
    app: App,
    private readonly preflight: PreflightResult,
    private readonly msg: Messages,
    private readonly lang: "en" | "zh",
    private readonly onConfirm: (payload: PublishConfirmPayload) => Promise<PublishSuccessInfo>
  ) {
    super(app);
    this.titleValue = preflight.note.title;
    this.selectedCategory =
      preflight.classification.recommendedCategory ||
      preflight.site.categories[0] ||
      "Uncategorized";
    this.tags = [...preflight.classification.recommendedTags];
    this.slugValue = preflight.classification.suggestedSlug || "";
  }

  onOpen(): void {
    this.modalEl.addClass("tsp-modal");
    this.renderForm();
  }

  onClose(): void {
    this.contentEl.empty();
  }

  private renderForm(): void {
    const { contentEl, preflight, msg } = this;
    contentEl.empty();

    const pidState = checkPostIdGuard(
      preflight.note.postId,
      this.titleValue,
      preflight.site,
      this.forceNewPost,
      this.lang
    );
    const activeSecurityFindings = [
      ...preflight.securityFindings.filter(
        (f) =>
          f.ruleId !== "POST_ID_IS_PAGE" &&
          f.ruleId !== "POST_ID_TITLE_DIFF" &&
          f.ruleId !== "POST_ID_NOT_FOUND"
      ),
      ...pidState.findings,
    ];
    const activeReview = reviewPreflight({
      note: preflight.note,
      site: preflight.site,
      title: this.titleValue,
      categories: [this.selectedCategory],
      classification: preflight.classification,
      securityFindings: activeSecurityFindings,
      lang: this.lang,
    });

    const header = contentEl.createDiv({ cls: "tsp-header" });
    header.createEl("div", { text: msg.modalTitle, cls: "tsp-title" });

    const badges = header.createDiv({ cls: "tsp-badges" });
    const verdictText =
      activeReview.verdict === "block"
        ? msg.verdictBlock
        : activeReview.verdict === "warn"
        ? msg.verdictWarn
        : msg.verdictPass;
    badges.createSpan({
      text: verdictText,
      cls: `tsp-badge tsp-badge-${activeReview.verdict}`,
    });

    const isUpdate = pidState.action === "update" && Boolean(preflight.postId);
    badges.createSpan({
      text: isUpdate && preflight.postId ? msg.actionUpdate(preflight.postId) : msg.actionNew,
      cls: "tsp-badge tsp-badge-action",
    });

    if (preflight.duplicateAlreadyPublished && !isUpdate) {
      contentEl.createDiv({
        text: msg.duplicateNotice(preflight.duplicateAlreadyPublished.postId),
        cls: "tsp-dup-banner",
      });
    }

    const titleGroup = contentEl.createDiv({ cls: "tsp-field" });
    titleGroup.createEl("label", { text: msg.labelTitle });
    const titleInput = titleGroup.createEl("input", {
      type: "text",
      value: this.titleValue,
      cls: "tsp-input",
    });
    titleInput.addEventListener("input", () => {
      this.titleValue = titleInput.value;
    });

    const row = contentEl.createDiv({ cls: "tsp-row" });

    const catGroup = row.createDiv({ cls: "tsp-field tsp-col" });
    catGroup.createEl("label", { text: msg.labelCategory });
    const catSelect = catGroup.createEl("select", { cls: "tsp-select" });
    const cats =
      preflight.site.categories.length > 0 ? preflight.site.categories : [this.selectedCategory];
    for (const c of cats) {
      const opt = catSelect.createEl("option", { value: c, text: c });
      if (c === this.selectedCategory) {
        opt.selected = true;
      }
    }
    catSelect.addEventListener("change", () => {
      this.selectedCategory = catSelect.value;
    });

    if (preflight.classification.reasons.length > 0) {
      catGroup.createDiv({
        text: msg.autoClassifyHint + preflight.classification.reasons.join("; "),
        cls: "tsp-hint",
      });
    }

    const slugGroup = row.createDiv({ cls: "tsp-field tsp-col" });
    slugGroup.createEl("label", { text: msg.labelSlug });
    const slugInput = slugGroup.createEl("input", {
      type: "text",
      value: this.slugValue,
      placeholder: msg.slugPlaceholder,
      cls: "tsp-input",
    });
    slugInput.addEventListener("input", () => {
      this.slugValue = slugInput.value;
    });

    const tagGroup = contentEl.createDiv({ cls: "tsp-field" });
    tagGroup.createEl("label", { text: msg.labelTags });
    const tagBox = tagGroup.createDiv({ cls: "tsp-tag-box" });
    const tagInput = tagGroup.createEl("input", {
      type: "text",
      placeholder: msg.tagPlaceholder,
      cls: "tsp-input",
    });

    const renderTags = () => {
      tagBox.empty();
      for (const t of this.tags) {
        const chip = tagBox.createSpan({ cls: "tsp-chip" });
        chip.createSpan({ text: t });
        const rm = chip.createSpan({ text: "×", cls: "tsp-chip-remove" });
        rm.addEventListener("click", () => {
          this.tags = this.tags.filter((x) => x !== t);
          renderTags();
        });
      }
    };
    renderTags();

    tagInput.addEventListener("keydown", (e: KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        const val = tagInput.value.trim();
        if (val && !this.tags.includes(val)) {
          this.tags.push(val);
          renderTags();
        }
        tagInput.value = "";
      }
    });

    const availableQuickTags = preflight.site.tags.filter((t) => !this.tags.includes(t));
    if (availableQuickTags.length > 0) {
      const quickRow = tagGroup.createDiv({ cls: "tsp-quick-tags" });
      quickRow.createSpan({ text: msg.siteTagsLabel, cls: "tsp-hint" });
      for (const st of availableQuickTags) {
        const pill = quickRow.createSpan({ text: `+ ${st}`, cls: "tsp-quick-pill" });
        pill.addEventListener("click", () => {
          if (!this.tags.includes(st)) {
            this.tags.push(st);
            this.renderForm();
          }
        });
      }
    }

    if (preflight.classification.summary) {
      const sumGroup = contentEl.createDiv({ cls: "tsp-field" });
      sumGroup.createEl("label", { text: msg.labelSummary });
      sumGroup.createDiv({ text: preflight.classification.summary, cls: "tsp-summary-box" });
    }

    if (preflight.note.postId) {
      const pidBox = contentEl.createDiv({ cls: "tsp-pid-box" });
      const label = pidBox.createEl("label", { cls: "tsp-checkbox-label" });
      const cb = label.createEl("input", { type: "checkbox" });
      cb.checked = this.forceNewPost;
      cb.addEventListener("change", () => {
        this.forceNewPost = cb.checked;
        this.renderForm();
      });
      label.createSpan({
        text: msg.forceNewPostLabel(preflight.note.postId, preflight.remotePostTitle),
      });
    }

    const preflightBox = contentEl.createDiv({ cls: "tsp-preflight" });
    preflightBox.createDiv({ text: msg.preflightSectionTitle, cls: "tsp-preflight-title" });

    const imgTotal = preflight.note.images.length;
    const imgMissing = preflight.note.images.filter((i) => !i.exists).length;
    preflightBox.createDiv({
      text:
        imgTotal === 0
          ? msg.imagesNone
          : imgMissing > 0
          ? msg.imagesMissing(imgTotal, imgMissing)
          : msg.imagesReady(imgTotal),
      cls: imgMissing > 0 ? "tsp-item-block" : "tsp-item-ok",
    });

    for (const issue of activeReview.blockingIssues) {
      preflightBox.createDiv({ text: issue, cls: "tsp-item-block" });
    }
    for (const warn of activeReview.warnings) {
      preflightBox.createDiv({ text: warn, cls: "tsp-item-warn" });
    }
    for (const okItem of activeReview.checklist) {
      preflightBox.createDiv({ text: okItem, cls: "tsp-item-ok" });
    }

    const footer = contentEl.createDiv({ cls: "tsp-footer" });
    const cancelBtn = footer.createEl("button", { text: msg.btnCancel, cls: "tsp-btn" });
    cancelBtn.addEventListener("click", () => this.close());

    const blocked = activeReview.verdict === "block";
    const draftBtn = footer.createEl("button", { text: msg.btnSaveDraft, cls: "tsp-btn" });
    const pubBtn = footer.createEl("button", {
      text: isUpdate ? msg.btnUpdatePublish : msg.btnPublish,
      cls: "tsp-btn mod-cta",
    });
    if (blocked) {
      draftBtn.disabled = true;
      pubBtn.disabled = true;
    }

    draftBtn.addEventListener("click", () => void this.submit("draft", draftBtn, pubBtn));
    pubBtn.addEventListener("click", () => void this.submit("publish", draftBtn, pubBtn));
  }

  private async submit(
    status: "publish" | "draft",
    draftBtn: HTMLButtonElement,
    pubBtn: HTMLButtonElement
  ): Promise<void> {
    if (this.submitting) return;
    if (!this.titleValue.trim()) {
      new Notice(this.msg.titleRequired);
      return;
    }
    this.submitting = true;
    draftBtn.disabled = true;
    pubBtn.disabled = true;
    pubBtn.setText(this.msg.btnPublishing);

    try {
      const info = await this.onConfirm({
        title: this.titleValue.trim(),
        categories: [this.selectedCategory],
        tags: this.tags,
        slug: this.slugValue.trim() || null,
        status,
        forceNewPost: this.forceNewPost,
      });
      this.renderSuccess(info);
      new Notice(this.msg.publishSuccessNotice(info.postId, info.title), 5000);
    } catch (err) {
      const errText = err instanceof Error ? err.message : String(err);
      new Notice(this.msg.publishFailedNotice(errText), 6000);
      this.submitting = false;
      this.renderForm();
    }
  }

  private renderSuccess(info: PublishSuccessInfo): void {
    const { contentEl, msg } = this;
    contentEl.empty();
    const box = contentEl.createDiv({ cls: "tsp-success-box" });
    box.createEl("div", { text: msg.successHeading, cls: "tsp-title" });
    box.createDiv({
      text: msg.successMeta(info.actionExecuted, info.postId, info.status),
      cls: "tsp-hint",
    });
    box.createDiv({ text: msg.successCategories(info.categories.join(", ")) });
    box.createDiv({ text: msg.successTags(info.tags.join(", ")) });
    box.createDiv({
      text: msg.successImagesAndFm(info.uploadedImagesCount, info.wroteBackFrontmatter),
    });

    if (info.liveUrl) {
      const linkRow = box.createDiv({ cls: "tsp-link-row" });
      const anchor = linkRow.createEl("a", {
        text: info.liveUrl,
        href: info.liveUrl,
      });
      anchor.setAttr("target", "_blank");
    }

    const closeBtn = box.createEl("button", {
      text: msg.btnDone,
      cls: "tsp-btn mod-cta",
    });
    closeBtn.addEventListener("click", () => this.close());
  }
}
