#!/usr/bin/env node
const fs = require('node:fs');
const path = require('node:path');
const { normalize } = require('../extension/shared/schema.js');

const root = path.join(__dirname, '..', 'themes');
const validSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const validTag = /^[a-z0-9][a-z0-9 -]{0,24}$/i;
const record = value => value && typeof value === 'object' && !Array.isArray(value);
let failures = 0;

for (const {name: slug} of fs.readdirSync(root, {withFileTypes: true}).filter(entry => entry.isDirectory())) {
  const file = path.join(root, slug, slug + '.json');
  const problems = [];
  try {
    if (!validSlug.test(slug)) problems.push('Use a lowercase, hyphenated folder name.');
    if (fs.statSync(file).size > 5 * 1024 * 1024) throw Error('Theme files must be 5 MiB or smaller.');
    const theme = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (theme?.format !== 'youtube-theme-studio-theme' || theme.version !== 1) {
      problems.push('Export the file with Share theme → Download theme.');
    }
    if (!record(theme?.settings)) problems.push('Expected a settings object.');
    else {
      const clean = normalize(theme.settings);
      for (const [key, value] of Object.entries(theme.settings)) {
        if (!Object.hasOwn(clean, key)) problems.push('Unknown setting: ' + key);
        else if (value !== null && typeof value !== 'object' && clean[key] !== value) {
          problems.push('Invalid value for ' + key);
        }
      }
    }
    if (!record(theme?.assets) || Object.keys(theme.assets).length > 1) problems.push('Expected an assets object with at most one backdrop.');
    else if (theme.settings?.backgroundAssetVersion && !Object.hasOwn(theme.assets, theme.settings.backgroundAssetVersion)) {
      problems.push('The referenced backdrop is missing from assets.');
    }
    const meta = theme?.meta;
    if (!record(meta) || typeof meta.name !== 'string' || !meta.name.trim()) problems.push('Add a display name in meta.name.');
    if (meta?.description !== undefined && typeof meta.description !== 'string') problems.push('meta.description must be text.');
    if (meta?.author !== undefined && (typeof meta.author !== 'string' || !/^[a-z0-9-]{1,39}$/i.test(meta.author))) {
      problems.push('meta.author must be a GitHub username.');
    }
    if (meta?.tags !== undefined && (!Array.isArray(meta.tags) || meta.tags.some(tag => typeof tag !== 'string' || !validTag.test(tag)))) {
      problems.push('Use short text tags in meta.tags.');
    }
    if (meta?.added !== undefined && (typeof meta.added !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(meta.added))) {
      problems.push('Use YYYY-MM-DD in meta.added.');
    }
  } catch (error) {
    problems.push(error.message);
  }
  if (problems.length) { failures++; console.error(slug + '\n  ' + problems.join('\n  ')); }
  else console.log(slug + ' is valid');
}

process.exitCode = failures ? 1 : 0;
