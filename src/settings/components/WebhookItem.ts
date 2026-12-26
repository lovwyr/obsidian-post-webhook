import { Modal, Setting, App, Notice } from 'obsidian';
import { DEFAULT_RESPONSE_FILE_APPEND_HEADER, Webhook, ResponseHandlingMode } from '../../types';
import { VaultFolderSuggest } from './VaultFolderSuggest';

export class WebhookItem extends Modal {
  constructor(
    app: App,
    private webhook: Webhook,
    private index: number,
    private onUpdate: (index: number, updates: Partial<Webhook>) => Promise<void>,
    private onRemove: (index: number) => Promise<void>
  ) {
    super(app);
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();

    contentEl.createEl('h2', { text: 'Edit Webhook' });

    new Setting(contentEl)
      .setName('Webhook Name')
      .setDesc('Enter a name for this Webhook')
      .addText(text => text
        .setValue(this.webhook.name)
        .onChange(async (value) => {
          await this.onUpdate(this.index, { name: value });
        }));

    new Setting(contentEl)
      .setName('Webhook URL')
      .setDesc('Enter the URL for this Webhook')
      .addText(text => text
        .setValue(this.webhook.url)
        .onChange(async (value) => {
          await this.onUpdate(this.index, { url: value });
        }));

    new Setting(contentEl)
      .setName('Response Handling')
      .setDesc('Choose how to handle the Webhook response')
      .addDropdown(dropdown => {
        dropdown
          .addOption('none', 'Do not use response')
          .addOption('append', 'Append to note')
          .addOption('new', 'Create new note')
          .addOption('overwrite', 'Overwrite note')
          .addOption('frontmatter', 'Merge to Frontmatter')
          .addOption('file', 'Write to file')
          .addOption('ask', 'Ask every time')
          .setValue(this.webhook.responseHandling)
          .onChange(async (value) => {
            const responseHandling = value as ResponseHandlingMode;
            this.webhook.responseHandling = responseHandling;
            const updates: Partial<Webhook> = { responseHandling };
            if (responseHandling === 'file' && this.webhook.responseFileAppendHeaderTemplate === undefined) {
              this.webhook.responseFileAppendHeaderTemplate = DEFAULT_RESPONSE_FILE_APPEND_HEADER;
              updates.responseFileAppendHeaderTemplate = DEFAULT_RESPONSE_FILE_APPEND_HEADER;
            }
            await this.onUpdate(this.index, {
              ...updates
            });
            this.onOpen();
          });
      });

    if (this.webhook.responseHandling === 'file' || this.webhook.responseHandling === 'ask') {
      new Setting(contentEl)
        .setName('Destination folder')
        .setDesc(this.webhook.responseHandling === 'ask'
          ? 'Used if you choose Write to file. Start typing to choose an existing folder or enter a new path. Templates are supported.'
          : 'Vault folder for response files. Start typing to choose an existing folder or enter a new path. Templates are supported.')
        .addText(text => {
          text
            .setValue(this.webhook.responseFileFolder ?? '')
            .setPlaceholder('Folder path');
          new VaultFolderSuggest(this.app, text.inputEl)
            .onSelect(async (folder) => {
              text.setValue(folder);
              await this.onUpdate(this.index, { responseFileFolder: folder });
            });
          text.inputEl.addEventListener('blur', async () => {
            await this.onUpdate(this.index, { responseFileFolder: text.getValue().trim() });
          });
        });

      new Setting(contentEl)
        .setName('File name template')
        .setDesc(this.webhook.responseHandling === 'ask'
          ? 'Used if you choose Write to file. Use {{date:FORMAT}}, {{webhook.id}}, {{webhook.name}}, and {{response.status}}.'
          : 'Markdown file name. Use {{date:FORMAT}}, {{webhook.id}}, {{webhook.name}}, and {{response.status}}. Do not include a folder path.')
        .addText(text => {
          text
            .setValue(this.webhook.responseFileNameTemplate ?? '')
            .setPlaceholder('{{date:YYYY-MM-DD}}-{{webhook.name}}.md');
          text.inputEl.addEventListener('blur', async () => {
            await this.onUpdate(this.index, { responseFileNameTemplate: text.getValue().trim() });
          });
        });

      new Setting(contentEl)
        .setName('Include header on every write')
        .setDesc('Write the configured header before every response, including the first response in a new file.')
        .addToggle(toggle => toggle
          .setValue(this.webhook.responseFileIncludeHeader ?? true)
          .onChange(async (value) => {
            this.webhook.responseFileIncludeHeader = value;
            await this.onUpdate(this.index, { responseFileIncludeHeader: value });
            this.onOpen();
          }));

      if (this.webhook.responseFileIncludeHeader ?? true) {
        new Setting(contentEl)
          .setName('Response header template')
          .setDesc('Written before every response saved to the file. Supports the same placeholders.')
          .addTextArea(text => {
            text
              .setValue(this.webhook.responseFileAppendHeaderTemplate ?? DEFAULT_RESPONSE_FILE_APPEND_HEADER)
              .setPlaceholder(DEFAULT_RESPONSE_FILE_APPEND_HEADER);
            text.inputEl.addEventListener('blur', async () => {
              await this.onUpdate(this.index, { responseFileAppendHeaderTemplate: text.getValue() });
            });
            text.inputEl.rows = 3;
          });
      }

      new Setting(contentEl)
        .setName('Include frontmatter on file creation')
        .setDesc('Add one configured YAML frontmatter entry when a new response file is created. Existing files are not changed.')
        .addToggle(toggle => toggle
          .setValue(this.webhook.responseFileIncludeFrontmatter ?? false)
          .onChange(async (value) => {
            this.webhook.responseFileIncludeFrontmatter = value;
            await this.onUpdate(this.index, { responseFileIncludeFrontmatter: value });
            this.onOpen();
          }));

      if (this.webhook.responseFileIncludeFrontmatter ?? false) {
        new Setting(contentEl)
          .setName('Frontmatter key template')
          .setDesc('YAML key for the new file. Supports date, webhook, and response placeholders.')
          .addText(text => {
            text
              .setValue(this.webhook.responseFileFrontmatterKeyTemplate ?? '')
              .setPlaceholder('webhook');
            text.inputEl.addEventListener('blur', async () => {
              await this.onUpdate(this.index, {
                responseFileFrontmatterKeyTemplate: text.getValue()
              });
            });
          });

        new Setting(contentEl)
          .setName('Frontmatter value template')
          .setDesc('YAML value for the new file. Supports date, webhook, and response placeholders.')
          .addText(text => {
            text
              .setValue(this.webhook.responseFileFrontmatterValueTemplate ?? '')
              .setPlaceholder('{{webhook.name}}');
            text.inputEl.addEventListener('blur', async () => {
              await this.onUpdate(this.index, {
                responseFileFrontmatterValueTemplate: text.getValue()
              });
            });
          });
      }

    }

    if (this.webhook.responseHandling === 'frontmatter') {
      new Setting(contentEl)
        .setName('Frontmatter Key Prefix')
        .setDesc('Prefix added to each JSON key before writing to frontmatter. Leave blank to use keys as-is.')
        .addText(text => text
          .setValue(this.webhook.frontmatterKeyPrefix ?? '')
          .onChange(async (value) => {
            await this.onUpdate(this.index, { frontmatterKeyPrefix: value });
          }));

      new Setting(contentEl)
        .setName('Conflict Strategy')
        .setDesc('What to do when a key already exists in the note\'s frontmatter.')
        .addDropdown(dropdown => dropdown
          .addOption('skip', 'Skip (keep existing value)')
          .addOption('overwrite', 'Overwrite (replace with new value)')
          .setValue(this.webhook.frontmatterConflictStrategy ?? 'skip')
          .onChange(async (value) => {
            await this.onUpdate(this.index, {
              frontmatterConflictStrategy: value as 'skip' | 'overwrite'
            });
          }));
    }

    new Setting(contentEl)
      .setName('Process Inline Fields')
      .setDesc('Include inline fields (field:: value) in the webhook payload')
      .addToggle(toggle => toggle
        .setValue(this.webhook.processInlineFields || false)
        .onChange(async (value) => {
          await this.onUpdate(this.index, { processInlineFields: value });
        }));

    new Setting(contentEl)
      .setName('Exclude Attachments')
      .setDesc('Do not send any attachments with this Webhook')
      .addToggle(toggle => toggle
        .setValue(this.webhook.excludeAttachments || false)
        .onChange(async (value) => {
          await this.onUpdate(this.index, { excludeAttachments: value });
        }));

    new Setting(contentEl)
      .setName('Include Webhook context')
      .setDesc('Enable adding another note with context before sending this Webhook')
      .addToggle(toggle => toggle
        .setValue(this.webhook.includeVariableNote || false)
        .onChange(async (value) => {
          await this.onUpdate(this.index, { includeVariableNote: value });
        }));

    new Setting(contentEl)
      .setName('Send Rendered HTML')
      .setDesc('Include rendered HTML in the webhook payload. Requires note to be in Reading view.')
      .addToggle(toggle => toggle
        .setValue(this.webhook.sendRenderedHtml || false)
        .onChange(async (value) => {
          await this.onUpdate(this.index, { sendRenderedHtml: value });
        }));

    new Setting(contentEl)
      .setName('Convert Internal Links to Obsidian URIs')
      .setDesc('Convert internal links in the format [[Note Name]] to Obsidian URIs.')
      .addToggle(toggle => toggle
        .setValue(this.webhook.convertInternalLinksToObsidianURIs || false)
        .onChange(async (value) => {
          await this.onUpdate(this.index, { convertInternalLinksToObsidianURIs: value });
        }));

    new Setting(contentEl)
      .setName('Include Raw Content')
      .setDesc('Include the raw note content with frontmatter intact. When enabled, disables frontmatter parsing.')
      .addToggle(toggle => toggle
        .setValue(this.webhook.includeRawContent || false)
        .onChange(async (value) => {
          await this.onUpdate(this.index, { includeRawContent: value });
        }));

    new Setting(contentEl)
      .setName('Timeout')
      .setDesc('The time in seconds to wait for a response. Leave blank to use the default timeout.')
      .addText(text => {
        text
          .setValue(this.webhook.timeout?.toString() || '')
          .setPlaceholder('60');

        text.inputEl.addEventListener('blur', async () => {
          const value = text.getValue().trim();
          if (!value) {
            await this.onUpdate(this.index, { timeout: undefined });
            return;
          }

          const timeout = parseInt(value, 10);
          if (Number.isInteger(timeout) && timeout > 0) {
            await this.onUpdate(this.index, { timeout });
          } else {
            new Notice('Timeout must be a positive number.');
            text.setValue(this.webhook.timeout?.toString() || '');
          }
        });
      });

    new Setting(contentEl)
      .setName('Custom Headers')
      .setDesc('Enter headers as JSON')
      .addTextArea(text => {
        text
          .setValue(this.webhook.headers || '')
          .setPlaceholder('{\n  "Authorization": "Bearer your-token",\n  "X-Custom-Header": "custom-value"\n}');

        text.inputEl.addEventListener('blur', async () => {
          const value = text.getValue().trim();
          if (!value) {
            await this.onUpdate(this.index, { headers: '' });
            return;
          }

          try {
            const parsedHeaders = JSON.parse(value);
            if (parsedHeaders && typeof parsedHeaders === 'object') {
              const sensitiveNames = /^(authorization|proxy-authorization|cookie|x-api-key|api-key|x-auth-token)$/i;
              for (const [headerName, headerValue] of Object.entries(parsedHeaders)) {
                if (sensitiveNames.test(headerName) && typeof headerValue === 'string') {
                  const secretId = `post-webhook:${this.webhook.id}:${headerName.toLowerCase()}`;
                  this.app.secretStorage.setSecret(secretId, headerValue);
                  parsedHeaders[headerName] = `secret:${secretId}`;
                }
              }
            }
            await this.onUpdate(this.index, { headers: JSON.stringify(parsedHeaders) });
          } catch (e) {
            new Notice('Invalid JSON format in headers');
            text.setValue(this.webhook.headers || '');
          }
        });

        text.inputEl.rows = 4;
        text.inputEl.cols = 40;
      });

    new Setting(contentEl)
      .addButton(button => button
        .setButtonText('Remove Webhook')
        .setClass('mod-warning')
        .onClick(async () => {
          await this.onRemove(this.index);
          this.close();
        }));
  }

  onClose() {
    const { contentEl } = this;
    contentEl.empty();
  }
}