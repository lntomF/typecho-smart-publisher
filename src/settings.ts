import { App, Notice, PluginSettingTab, Setting } from "obsidian";
import { getMessages } from "./i18n";
import type TypechoSmartPublisherPlugin from "./main";
import { DEFAULT_TAXONOMY, type UiLanguage } from "./types";

export class TypechoSmartPublisherSettingTab extends PluginSettingTab {
  constructor(app: App, private readonly plugin: TypechoSmartPublisherPlugin) {
    super(app, plugin);
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    const msg = getMessages(this.plugin.getActiveLang());

    new Setting(containerEl).setName(msg.settingsConnectionHeading).setHeading();

    new Setting(containerEl)
      .setName(msg.settingsSiteUrlName)
      .setDesc(msg.settingsSiteUrlDesc)
      .addText((text) =>
        text
          .setPlaceholder("https://example.com")
          .setValue(this.plugin.settings.siteUrl)
          .onChange(async (value) => {
            this.plugin.settings.siteUrl = value.trim().replace(/\/+$/, "");
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName(msg.settingsXmlrpcUrlName)
      .setDesc(msg.settingsXmlrpcUrlDesc)
      .addText((text) =>
        text
          .setPlaceholder("https://example.com/index.php/action/xmlrpc")
          .setValue(this.plugin.settings.xmlrpcUrl)
          .onChange(async (value) => {
            this.plugin.settings.xmlrpcUrl = value.trim();
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName(msg.settingsUsernameName)
      .setDesc(msg.settingsUsernameDesc)
      .addText((text) =>
        text
          .setPlaceholder("admin")
          .setValue(this.plugin.settings.username)
          .onChange(async (value) => {
            this.plugin.settings.username = value.trim();
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName(msg.settingsPasswordName)
      .setDesc(msg.settingsPasswordDesc)
      .addText((text) => {
        text.inputEl.type = "password";
        text
          .setPlaceholder("••••••••")
          .setValue(this.plugin.settings.password)
          .onChange(async (value) => {
            this.plugin.settings.password = value;
            await this.plugin.saveSettings();
          });
      });

    new Setting(containerEl)
      .setName(msg.settingsTestConnName)
      .setDesc(msg.settingsTestConnDesc)
      .addButton((btn) =>
        btn.setButtonText(msg.settingsTestConnBtn).onClick(() => {
          void (async () => {
            btn.setDisabled(true);
            btn.setButtonText(msg.settingsTestConnTesting);
            try {
              const site = await this.plugin.createClient().fetchSiteTaxonomy();
              new Notice(
                msg.settingsTestConnOk(site.categories.length, site.recentPosts.length),
                5000
              );
            } catch (err) {
              const errText = err instanceof Error ? err.message : String(err);
              new Notice(msg.settingsTestConnFail(errText), 6000);
            } finally {
              btn.setDisabled(false);
              btn.setButtonText(msg.settingsTestConnBtn);
            }
          })();
        })
      );

    new Setting(containerEl).setName(msg.settingsWorkflowHeading).setHeading();

    new Setting(containerEl)
      .setName(msg.settingsLanguageName)
      .setDesc(msg.settingsLanguageDesc)
      .addDropdown((dd) =>
        dd
          .addOption("auto", "Auto")
          .addOption("en", "English")
          .addOption("zh", "简体中文")
          .setValue(this.plugin.settings.language)
          .onChange(async (value) => {
            this.plugin.settings.language = value as UiLanguage;
            await this.plugin.saveSettings();
            this.display();
          })
      );

    new Setting(containerEl)
      .setName(msg.settingsWriteBackName)
      .setDesc(msg.settingsWriteBackDesc)
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.writeBackFrontmatter).onChange(async (val) => {
          this.plugin.settings.writeBackFrontmatter = val;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName(msg.settingsAutoClassifyName)
      .setDesc(msg.settingsAutoClassifyDesc)
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.enableAutoClassify).onChange(async (val) => {
          this.plugin.settings.enableAutoClassify = val;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl).setName(msg.settingsTaxonomyHeading).setHeading();

    new Setting(containerEl)
      .setName(msg.settingsTaxonomyName)
      .setDesc(msg.settingsTaxonomyDesc)
      .addButton((btn) =>
        btn.setButtonText(msg.settingsResetTaxonomyBtn).onClick(() => {
          void (async () => {
            this.plugin.settings.taxonomyJson = JSON.stringify(DEFAULT_TAXONOMY, null, 2);
            await this.plugin.saveSettings();
            new Notice(msg.settingsTaxonomyReset);
            this.display();
          })();
        })
      );

    const textarea = containerEl.createEl("textarea", {
      cls: "tsp-taxonomy-textarea",
    });
    textarea.value = this.plugin.settings.taxonomyJson;
    textarea.rows = 14;
    textarea.addEventListener("change", () => {
      void (async () => {
        try {
          JSON.parse(textarea.value);
          this.plugin.settings.taxonomyJson = textarea.value;
          await this.plugin.saveSettings();
          new Notice(msg.settingsTaxonomySaved);
        } catch {
          new Notice(msg.settingsTaxonomyInvalid, 5000);
        }
      })();
    });
  }
}
