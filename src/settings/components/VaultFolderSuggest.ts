import { AbstractInputSuggest, App, TFolder } from 'obsidian';

export class VaultFolderSuggest extends AbstractInputSuggest<string> {
  constructor(app: App, inputEl: HTMLInputElement) {
    super(app, inputEl);
  }

  protected getSuggestions(query: string): string[] {
    const normalizedQuery = query.trim().toLowerCase();
    return this.app.vault.getAllLoadedFiles()
      .filter((file): file is TFolder => file instanceof TFolder)
      .map(folder => folder.path)
      .filter(path => path !== '' && path.toLowerCase().includes(normalizedQuery))
      .sort((left, right) => left.localeCompare(right));
  }

  renderSuggestion(folder: string, element: HTMLElement): void {
    element.setText(folder);
  }
}
