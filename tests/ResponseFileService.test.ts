import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { App } from 'obsidian';
import { TFile, TFolder } from 'obsidian';
import {
  renderResponseFileTemplate,
  resolveResponseFilePath,
  ResponseFileService
} from '../src/services/ResponseFileService';

const vaultFiles = new Map<string, TFile | TFolder>();
const fileContents = new Map<string, string>();

vi.mock('obsidian', () => ({
  TFile: class MockTFile {
    constructor(public path: string) {}
  },
  TFolder: class MockTFolder {
    constructor(public path: string) {}
  }
}));

const templateData = {
  date: new Date(2026, 11, 26, 15, 4, 5),
  webhook: { id: 'hook-123', name: 'Daily Summary' },
  response: { status: 201 }
};

function createFile(path: string): TFile {
  const file = Object.create(TFile.prototype) as TFile;
  Object.assign(file, { path });
  return file;
}

function createFolder(path: string): TFolder {
  const folder = Object.create(TFolder.prototype) as TFolder;
  Object.assign(folder, { path });
  return folder;
}

function createMockApp(): App {
  const vault = {
    getAbstractFileByPath: (path: string) => vaultFiles.get(path) ?? null,
    createFolder: async (path: string) => {
      const folder = createFolder(path);
      vaultFiles.set(path, folder);
      return folder;
    },
    create: async (path: string, content: string) => {
      const file = createFile(path);
      vaultFiles.set(path, file);
      fileContents.set(path, content);
      return file;
    },
    read: async (file: TFile) => fileContents.get(file.path) ?? '',
    modify: async (file: TFile, content: string) => {
      fileContents.set(file.path, content);
    }
  };
  return { vault } as unknown as App;
}

describe('ResponseFileService', () => {
  beforeEach(() => {
    vaultFiles.clear();
    fileContents.clear();
  });

  it('renders date, webhook, and response placeholders', () => {
    expect(renderResponseFileTemplate(
      '{{date:YYYY-MM-DD HH:mm:ss}}-{{webhook.id}}-{{webhook.name}}-{{response.status}}',
      templateData
    )).toBe('2026-12-26 15:04:05-hook-123-Daily Summary-201');
  });

  it('rejects unknown placeholders and date formats that are missing', () => {
    expect(() => renderResponseFileTemplate('{{webhook.url}}', templateData))
      .toThrow('Unsupported response file template placeholder');
    expect(() => renderResponseFileTemplate('{{date:}}', templateData))
      .toThrow('Date placeholder must include a format');
  });

  it('resolves a templated markdown file inside the selected folder', () => {
    expect(resolveResponseFilePath(
      'Webhook Responses/{{date:YYYY}}/{{webhook.name}}',
      '{{date:YYYY-MM-DD}}-{{webhook.name}}',
      templateData
    )).toBe('Webhook Responses/2026/Daily Summary/2026-12-26-Daily Summary.md');
  });

  it('rejects empty folders, traversal, and filename paths', () => {
    expect(() => resolveResponseFilePath('', 'response.md', templateData))
      .toThrow('Choose a destination folder');
    expect(() => resolveResponseFilePath('/outside', 'response.md', templateData))
      .toThrow('relative to the vault root');
    expect(() => resolveResponseFilePath('../outside', 'response.md', templateData))
      .toThrow('invalid path segment');
    expect(() => resolveResponseFilePath('responses', '../outside.md', templateData))
      .toThrow('must resolve to a file name');
    expect(() => resolveResponseFilePath('responses', '{{webhook.name}}', {
      ...templateData,
      webhook: { ...templateData.webhook, name: '../outside' }
    })).toThrow('must resolve to a file name');
    expect(() => resolveResponseFilePath('{{date:[../]}}', 'response.md', templateData))
      .toThrow('invalid path segment');
    expect(() => resolveResponseFilePath('{{webhook.name}}', 'response.md', {
      ...templateData,
      webhook: { ...templateData.webhook, name: '/outside' }
    })).toThrow('relative to the vault root');
  });

  it('creates nested folders and writes the header on the first response', async () => {
    const app = createMockApp();
    const path = await ResponseFileService.write(app, {
      folder: 'Webhook Responses/{{date:YYYY}}/{{webhook.name}}',
      fileNameTemplate: '{{date:YYYY-MM-DD}}-{{webhook.id}}',
      includeHeader: true,
      appendHeaderTemplate: '## {{webhook.name}}',
      includeFrontmatter: false,
      frontmatterKeyTemplate: '',
      frontmatterValueTemplate: '',
      content: 'First response',
      ...templateData
    });

    expect(path).toBe('Webhook Responses/2026/Daily Summary/2026-12-26-hook-123.md');
    expect(vaultFiles.get('Webhook Responses')).toBeInstanceOf(TFolder);
    expect(vaultFiles.get('Webhook Responses/2026')).toBeInstanceOf(TFolder);
    expect(vaultFiles.get('Webhook Responses/2026/Daily Summary')).toBeInstanceOf(TFolder);
    expect(fileContents.get(path)).toBe('## Daily Summary\n\nFirst response');
  });

  it('appends a templated header and response without changing existing content', async () => {
    const app = createMockApp();
    const existing = createFile('Webhook Responses/response.md');
    vaultFiles.set(existing.path, existing);
    fileContents.set(existing.path, 'Previous entry  \n');

    await ResponseFileService.write(app, {
      folder: 'Webhook Responses',
      fileNameTemplate: 'response.md',
      includeHeader: true,
      appendHeaderTemplate: '## {{date:YYYY-MM-DD HH:mm}} — {{webhook.name}} (HTTP {{response.status}})',
      includeFrontmatter: false,
      frontmatterKeyTemplate: '',
      frontmatterValueTemplate: '',
      content: 'Next response',
      ...templateData
    });

    expect(fileContents.get(existing.path))
      .toBe('Previous entry  \n\n## 2026-12-26 15:04 — Daily Summary (HTTP 201)\n\nNext response');
  });

  it('reports a file at a path where a folder is required', async () => {
    const app = createMockApp();
    const conflictingFile = createFile('Webhook Responses');
    vaultFiles.set(conflictingFile.path, conflictingFile);

    await expect(ResponseFileService.write(app, {
      folder: 'Webhook Responses',
      fileNameTemplate: 'response.md',
      includeHeader: true,
      appendHeaderTemplate: '',
      includeFrontmatter: false,
      frontmatterKeyTemplate: '',
      frontmatterValueTemplate: '',
      content: 'Response',
      ...templateData
    })).rejects.toThrow('a file already exists there');
  });

  it('omits the header on every write when header inclusion is disabled', async () => {
    const app = createMockApp();
    const path = await ResponseFileService.write(app, {
      folder: 'Webhook Responses',
      fileNameTemplate: 'response.md',
      includeHeader: false,
      appendHeaderTemplate: '## Should not be written',
      includeFrontmatter: false,
      frontmatterKeyTemplate: '',
      frontmatterValueTemplate: '',
      content: 'First response',
      ...templateData
    });
    const existing = vaultFiles.get(path);
    if (!(existing instanceof TFile)) {
      throw new Error('Expected the response file to be created.');
    }

    await ResponseFileService.write(app, {
      folder: 'Webhook Responses',
      fileNameTemplate: 'response.md',
      includeHeader: false,
      appendHeaderTemplate: '## Should not be written',
      includeFrontmatter: false,
      frontmatterKeyTemplate: '',
      frontmatterValueTemplate: '',
      content: 'Second response',
      ...templateData
    });

    expect(fileContents.get(path)).toBe('First response\n\nSecond response');
  });

  it('writes templated YAML frontmatter only when creating a response file', async () => {
    const app = createMockApp();
    const options = {
      folder: 'Webhook Responses',
      fileNameTemplate: 'response.md',
      includeHeader: false,
      appendHeaderTemplate: '',
      includeFrontmatter: true,
      frontmatterKeyTemplate: 'source-{{webhook.id}}',
      frontmatterValueTemplate: '{{webhook.name}}: HTTP {{response.status}}',
      content: 'First response',
      ...templateData
    };

    const path = await ResponseFileService.write(app, options);
    expect(fileContents.get(path)).toBe(
      '---\n"source-hook-123": "Daily Summary: HTTP 201"\n---\n\nFirst response'
    );

    await ResponseFileService.write(app, { ...options, content: 'Second response' });
    expect(fileContents.get(path)).toBe(
      '---\n"source-hook-123": "Daily Summary: HTTP 201"\n---\n\nFirst response\n\nSecond response'
    );
  });

  it('escapes YAML scalar content and rejects an empty frontmatter key on creation', async () => {
    const app = createMockApp();
    const path = await ResponseFileService.write(app, {
      folder: 'Webhook Responses',
      fileNameTemplate: 'quoted.md',
      includeHeader: false,
      appendHeaderTemplate: '',
      includeFrontmatter: true,
      frontmatterKeyTemplate: 'note: "source"',
      frontmatterValueTemplate: 'line one\n"line two"',
      content: 'Response',
      ...templateData
    });

    expect(fileContents.get(path)).toBe(
      '---\n"note: \\"source\\"": "line one\\n\\"line two\\""\n---\n\nResponse'
    );

    await expect(ResponseFileService.write(app, {
      folder: 'Webhook Responses',
      fileNameTemplate: 'missing-key.md',
      includeHeader: false,
      appendHeaderTemplate: '',
      includeFrontmatter: true,
      frontmatterKeyTemplate: '   ',
      frontmatterValueTemplate: 'value',
      content: 'Response',
      ...templateData
    })).rejects.toThrow('Enter a frontmatter key');
  });
});
