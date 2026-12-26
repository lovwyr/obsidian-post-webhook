import { App, PluginSettingTab, Setting, setIcon, Notice } from 'obsidian';
import PostWebhookPlugin from '../main';
import { WebhookItem } from './components/WebhookItem';
import { Webhook } from '../types';

export class WebhookSettingsTab extends PluginSettingTab {
  plugin: PostWebhookPlugin;
  private activePage: 'general' | 'webhooks' = 'general';

  constructor(app: App, plugin: PostWebhookPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    const panelEl = this.renderPageNavigation(containerEl);

    if (this.activePage === 'general') {
      this.renderGeneralSettings(panelEl);
      return;
    }

    this.renderWebhookSettings(panelEl);
  }

  private renderPageNavigation(containerEl: HTMLElement): HTMLElement {
    const pages = [
      { id: 'general', label: 'General' },
      { id: 'webhooks', label: 'Webhooks' }
    ] as const;
    const tabList = containerEl.createDiv('post-webhook-settings-tabs');
    tabList.setAttribute('role', 'tablist');
    tabList.setAttribute('aria-label', 'Settings pages');

    for (const page of pages) {
      const isActive = this.activePage === page.id;
      const tabId = `post-webhook-settings-tab-${page.id}`;
      const button = tabList.createEl('button', {
        cls: isActive
          ? 'post-webhook-settings-tab is-active'
          : 'post-webhook-settings-tab',
        text: page.label,
        attr: {
          id: tabId,
          type: 'button',
          role: 'tab',
          'aria-selected': String(isActive),
          'aria-controls': 'post-webhook-settings-panel',
          tabindex: isActive ? '0' : '-1'
        }
      });
      button.addEventListener('click', () => {
        this.selectPage(page.id);
      });
      button.addEventListener('keydown', (event) => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
          return;
        }

        const currentIndex = pages.findIndex(({ id }) => id === page.id);
        const targetIndex = event.key === 'ArrowRight'
          ? (currentIndex + 1) % pages.length
          : event.key === 'ArrowLeft'
            ? (currentIndex - 1 + pages.length) % pages.length
            : event.key === 'Home'
              ? 0
              : event.key === 'End'
                ? pages.length - 1
                : -1;

        if (targetIndex === -1) {
          return;
        }

        event.preventDefault();
        this.selectPage(pages[targetIndex].id);
        this.containerEl.querySelector<HTMLButtonElement>(
          `#post-webhook-settings-tab-${pages[targetIndex].id}`
        )?.focus({ preventScroll: true });
      });
    }

    const panelEl = containerEl.createDiv('post-webhook-settings-panel');
    panelEl.setAttribute('role', 'tabpanel');
    panelEl.setAttribute('id', 'post-webhook-settings-panel');
    panelEl.setAttribute('aria-labelledby', `post-webhook-settings-tab-${this.activePage}`);
    panelEl.tabIndex = 0;
    return panelEl;
  }

  private selectPage(page: 'general' | 'webhooks'): void {
    if (this.activePage !== page) {
      this.activePage = page;
      this.display();
    }
  }

  private renderGeneralSettings(containerEl: HTMLElement): void {
    containerEl.createEl('h2', {
      text: 'General Settings',
      cls: 'mod-top-border'
    });

    new Setting(containerEl)
      .setName('Allow local and private network URLs')
      .setDesc('Allow webhooks to target localhost, loopback, and private LAN addresses. Link-local addresses, including 169.254.x.x, remain blocked. Enable only for endpoints you trust.')
      .addToggle(toggle => toggle
        .setValue(this.plugin.settings.allowLocalNetworkUrls ?? false)
        .onChange(async (value) => {
          this.plugin.settings.allowLocalNetworkUrls = value;
          await this.plugin.saveSettings();
        }));
  }

  private renderWebhookSettings(containerEl: HTMLElement): void {
    containerEl.createEl('h2', {
      text: 'Webhook Settings',
      cls: 'mod-top-border'
    });

    const webhooksList = containerEl.createDiv('webhooks-list');
    this.plugin.settings.webhooks.forEach((webhook, index) => {
      const webhookContainer = webhooksList.createDiv('webhook-item');
      webhookContainer.addClass('setting-item');
      
      const info = webhookContainer.createDiv('setting-item-info');
      const title = info.createDiv('setting-item-name');
      title.setText(webhook.name || 'Unnamed Webhook');

      const control = webhookContainer.createDiv('setting-item-control');
      control.style.display = 'flex';
      control.style.alignItems = 'center';
      control.style.gap = '8px';
      
      const copyButton = control.createEl('button', {
        cls: 'clickable-icon',
        attr: {
          'aria-label': 'Copy command ID'
        }
      });
      setIcon(copyButton, 'copy');
      
      copyButton.addEventListener('click', async (e) => {
        e.stopPropagation();
        const commandId = `post-webhook:post-webhook-note-${webhook.id}`;
        await navigator.clipboard.writeText(commandId);
        new Notice('Command ID copied to clipboard');
      });
      
      const settingsButton = control.createEl('button', {
        cls: 'clickable-icon',
        attr: {
          'aria-label': 'Edit webhook settings'
        }
      });
      setIcon(settingsButton, 'settings');
      
      settingsButton.addEventListener('click', (e) => {
        e.stopPropagation();
        this.showWebhookDetails(webhook, index);
      });
      
      const powerButton = control.createEl('button', {
        cls: 'clickable-icon',
        attr: {
          'aria-label': webhook.enabled ? 'Disable webhook' : 'Enable webhook'
        }
      });
      setIcon(powerButton, 'power');
      
      if (webhook.enabled === undefined || webhook.enabled) {
        powerButton.addClass('is-enabled');
        powerButton.style.color = 'var(--color-green)';
      } else {
        powerButton.addClass('is-disabled');
      }
      
      powerButton.addEventListener('click', async (e) => {
        e.stopPropagation();
        await this.updateWebhook(index, { enabled: !webhook.enabled });
        // Force re-registration of commands after toggling
        this.plugin.webhookCommands.registerCommands();
      });
      
      webhookContainer.addEventListener('click', () => {
        this.showWebhookDetails(webhook, index);
      });
    });

    new Setting(containerEl)
      .addButton(button => button
        .setButtonText('Add Webhook')
        .onClick(async () => {
          const newWebhook: Webhook = {
            id: crypto.randomUUID(),
            name: 'New Webhook',
            url: '',
            excludeAttachments: false,
            includeVariableNote: false,
            enabled: true,
            processInlineFields: false,
            responseHandling: 'append'
          };
          
          this.plugin.settings.webhooks.push(newWebhook);
          await this.plugin.saveSettings();
          
          // Immediately show the edit modal for the new webhook
          this.showWebhookDetails(newWebhook, this.plugin.settings.webhooks.length - 1);
          
          this.display();
        }));
  }

  private showWebhookDetails(webhook: Webhook, index: number): void {
    const modal = new WebhookItem(
      this.app,
      webhook,
      index,
      this.updateWebhook.bind(this),
      this.removeWebhook.bind(this)
    );
    modal.open();
  }

  private async updateWebhook(index: number, updates: Partial<Webhook>): Promise<void> {
    this.plugin.settings.webhooks[index] = {
      ...this.plugin.settings.webhooks[index],
      ...updates
    };
    await this.plugin.saveSettings();
    this.display();
  }

  private async removeWebhook(index: number): Promise<void> {
    this.plugin.settings.webhooks.splice(index, 1);
    await this.plugin.saveSettings();
    this.display();
  }
}