export interface WebhookSettings {
  webhooks: Webhook[];
  allowLocalNetworkUrls?: boolean;
}

export const DEFAULT_RESPONSE_FILE_APPEND_HEADER =
  '## {{date:YYYY-MM-DD HH:mm}} — {{webhook.name}} (HTTP {{response.status}})';

export interface Webhook {
  id: string;
  name: string;
  url: string;
  excludeAttachments?: boolean;
  includeVariableNote?: boolean;
  enabled?: boolean;
  processInlineFields?: boolean;
  responseHandling: ResponseHandlingMode;
  headers?: string;
  timeout?: number;
  sendRenderedHtml?: boolean;
  convertInternalLinksToObsidianURIs?: boolean;
  includeRawContent?: boolean;
  frontmatterKeyPrefix?: string;
  frontmatterConflictStrategy?: 'skip' | 'overwrite';
  responseFileFolder?: string;
  responseFileNameTemplate?: string;
  responseFileIncludeHeader?: boolean;
  responseFileAppendHeaderTemplate?: string;
  responseFileIncludeFrontmatter?: boolean;
  responseFileFrontmatterKeyTemplate?: string;
  responseFileFrontmatterValueTemplate?: string;
}

export interface ResponseFileContext {
  folder: string;
  fileNameTemplate: string;
  includeHeader: boolean;
  appendHeaderTemplate: string;
  includeFrontmatter: boolean;
  frontmatterKeyTemplate: string;
  frontmatterValueTemplate: string;
  webhookId: string;
  webhookName: string;
  responseStatus: number;
}

export interface Attachment {
  name: string;
  type: string;
  mimeType: string;
  size: number;
  data: string;
  path: string;
}

export interface WebhookPayload {
  content: string;
  filename: string;
  filepath: string;
  timestamp: number;
  createdAt: number;
  modifiedAt: number;
  attachments: Attachment[];
  renderedHtml?: string;
  [key: string]: any;
}

export interface WebhookResponse {
  status: number;
  text: string;
}

export interface VariableNote {
  title: string;
  path: string;
  variables: Record<string, string>;
}

export interface RequestOptions {
  headers?: Record<string, string>;
}

export interface IVariableNoteModal {
  onSubmit: (note: VariableNote | null) => void;
  onCancel: () => void;
  open: () => void;
  close: () => void;
}

export type ResponseHandlingMode = 'append' | 'new' | 'overwrite' | 'none' | 'ask' | 'frontmatter' | 'file';