import { App, TFile, TFolder } from 'obsidian';

export interface ResponseFileTemplateData {
  date?: Date;
  webhook: {
    id: string;
    name: string;
  };
  response: {
    status: number;
  };
}

export interface ResponseFileOptions extends ResponseFileTemplateData {
  folder: string;
  fileNameTemplate: string;
  includeHeader: boolean;
  appendHeaderTemplate: string;
  includeFrontmatter: boolean;
  frontmatterKeyTemplate: string;
  frontmatterValueTemplate: string;
  content: string;
}

export function renderResponseFileTemplate(template: string, data: ResponseFileTemplateData): string {
  const date = data.date ?? new Date();
  return template.replace(/\{\{([^{}]+)\}\}/g, (_placeholder, expression: string) => {
    if (expression.startsWith('date:')) {
      return formatLocalDate(date, expression.slice('date:'.length));
    }

    switch (expression) {
      case 'webhook.id':
        return data.webhook.id;
      case 'webhook.name':
        return data.webhook.name;
      case 'response.status':
        return String(data.response.status);
      default:
        throw new Error(`Unsupported response file template placeholder: {{${expression}}}`);
    }
  });
}

export function resolveResponseFilePath(
  folder: string,
  fileNameTemplate: string,
  data: ResponseFileTemplateData
): string {
  const normalizedFolder = normalizeFolder(renderResponseFileTemplate(folder, data));
  const fileName = renderFileName(renderResponseFileTemplate(fileNameTemplate, data));
  return normalizedFolder ? `${normalizedFolder}/${fileName}` : fileName;
}

export class ResponseFileService {
  static async write(app: App, options: ResponseFileOptions): Promise<string> {
    const templateData: ResponseFileTemplateData = {
      date: options.date ?? new Date(),
      webhook: options.webhook,
      response: options.response
    };
    const targetPath = resolveResponseFilePath(options.folder, options.fileNameTemplate, templateData);
    const renderedHeader = options.includeHeader
      ? renderResponseFileTemplate(options.appendHeaderTemplate, templateData).trim()
      : '';
    const existing = app.vault.getAbstractFileByPath(targetPath);
    const appendedContent = [renderedHeader, options.content].filter(Boolean).join('\n\n');

    if (existing && !(existing instanceof TFile)) {
      throw new Error(`Cannot write webhook response: "${targetPath}" is a folder.`);
    }

    if (existing instanceof TFile) {
      const currentContent = await app.vault.read(existing);
      const separator = currentContent.length === 0
        ? ''
        : currentContent.endsWith('\n')
          ? currentContent.endsWith('\n\n') ? '' : '\n'
          : '\n\n';
      await app.vault.modify(existing, `${currentContent}${separator}${appendedContent}`);
    } else {
      const frontmatter = options.includeFrontmatter
        ? this.renderFrontmatter(options.frontmatterKeyTemplate, options.frontmatterValueTemplate, templateData)
        : '';
      const responseContent = [frontmatter, renderedHeader, options.content].filter(Boolean).join('\n\n');
      const targetFolder = targetPath.includes('/')
        ? targetPath.slice(0, targetPath.lastIndexOf('/'))
        : '';
      await this.createFolderPath(app, targetFolder);
      await app.vault.create(targetPath, responseContent);
    }

    return targetPath;
  }

  private static renderFrontmatter(
    keyTemplate: string,
    valueTemplate: string,
    data: ResponseFileTemplateData
  ): string {
    const key = renderResponseFileTemplate(keyTemplate, data).trim();
    if (!key) {
      throw new Error('Enter a frontmatter key before writing the response file.');
    }

    const value = renderResponseFileTemplate(valueTemplate, data);
    return `---\n${JSON.stringify(key)}: ${JSON.stringify(value)}\n---`;
  }

  private static async createFolderPath(app: App, folderPath: string): Promise<void> {
    if (!folderPath) {
      return;
    }

    let currentPath = '';
    for (const segment of folderPath.split('/')) {
      currentPath = currentPath ? `${currentPath}/${segment}` : segment;
      const existing = app.vault.getAbstractFileByPath(currentPath);
      if (existing instanceof TFolder) {
        continue;
      }
      if (existing) {
        throw new Error(`Cannot create response folder "${currentPath}": a file already exists there.`);
      }

      try {
        await app.vault.createFolder(currentPath);
      } catch (error) {
        const createdByAnotherOperation = app.vault.getAbstractFileByPath(currentPath);
        if (createdByAnotherOperation instanceof TFolder) {
          continue;
        }
        throw error;
      }
    }
  }
}

function normalizeFolder(folder: string): string {
  const trimmedFolder = folder.trim().replace(/\\/g, '/');
  if (!trimmedFolder) {
    throw new Error('Choose a destination folder before writing the webhook response.');
  }
  if (trimmedFolder.startsWith('/') && trimmedFolder !== '/') {
    throw new Error('Response folder must be a path relative to the vault root.');
  }

  const segments = trimmedFolder === '/' ? [] : trimmedFolder.split('/');
  if (segments.some(segment => !segment || segment === '.' || segment === '..' || /[\u0000-\u001f\u007f<>:"|?*]/.test(segment))) {
    throw new Error('Response folder contains an invalid path segment.');
  }
  return segments.join('/');
}

function renderFileName(template: string): string {
  const rendered = template.trim();
  if (!rendered) {
    throw new Error('Configure a file name template before writing the webhook response.');
  }
  if (/[\\/]/.test(rendered)) {
    throw new Error('File name template must resolve to a file name, not a path.');
  }
  if (/[\u0000-\u001f\u007f<>:"|?*]/.test(rendered) || rendered === '.' || rendered === '..') {
    throw new Error('File name template contains invalid file name characters.');
  }

  const markdownName = rendered.toLowerCase().endsWith('.md') ? rendered : `${rendered}.md`;
  if (markdownName.endsWith('.') || markdownName.endsWith(' ')) {
    throw new Error('File name cannot end with a dot or space.');
  }
  return markdownName;
}

function formatLocalDate(date: Date, format: string): string {
  if (!format) {
    throw new Error('Date placeholder must include a format, for example {{date:YYYY-MM-DD}}.');
  }

  const values: Record<string, string> = {
    YYYY: String(date.getFullYear()).padStart(4, '0'),
    YY: String(date.getFullYear()).slice(-2),
    MM: String(date.getMonth() + 1).padStart(2, '0'),
    M: String(date.getMonth() + 1),
    DD: String(date.getDate()).padStart(2, '0'),
    D: String(date.getDate()),
    HH: String(date.getHours()).padStart(2, '0'),
    H: String(date.getHours()),
    mm: String(date.getMinutes()).padStart(2, '0'),
    m: String(date.getMinutes()),
    ss: String(date.getSeconds()).padStart(2, '0'),
    s: String(date.getSeconds())
  };

  return format.replace(/\[([^\]]*)\]|YYYY|YY|MM|M|DD|D|HH|H|mm|m|ss|s/g, (token, literal: string | undefined) =>
    literal ?? values[token]
  );
}
