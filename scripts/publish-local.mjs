import { copyFile, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const targetDirectory = process.env.PLUGINDIR?.trim();

if (!targetDirectory) {
  throw new Error('PLUGINDIR is not set. Add PLUGINDIR=<plugin directory> to .env.');
}

const resolvedTarget = path.resolve(projectRoot, targetDirectory);
if (resolvedTarget === projectRoot) {
  throw new Error('PLUGINDIR must point to the Obsidian plugin directory, not the project root.');
}

const manifest = JSON.parse(await readFile(path.join(projectRoot, 'manifest.json'), 'utf8'));

if (path.basename(resolvedTarget) !== manifest.id) {
  throw new Error(`PLUGINDIR must point to the plugin folder named "${manifest.id}".`);
}

const targetStats = await stat(resolvedTarget);
if (!targetStats.isDirectory()) {
  throw new Error('PLUGINDIR must point to an existing directory.');
}

for (const file of ['main.js', 'manifest.json', 'styles.css']) {
  await copyFile(path.join(projectRoot, file), path.join(resolvedTarget, file));
}

console.log(`Published ${manifest.name} (${manifest.version}) to the local Obsidian plugin folder.`);
