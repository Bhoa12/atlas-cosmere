#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const BLOCKED_EXTENSIONS = new Set(['.epub', '.mobi', '.azw', '.azw3', '.fb2', '.djvu']);
const TEXT_LIMITS = new Map([['.txt', 65536], ['.md', 262144], ['.html', 262144], ['.htm', 262144], ['.xml', 262144], ['.json', 262144], ['.csv', 262144], ['.yaml', 262144], ['.yml', 262144]]);

export function inspectPath(path, byteSize) {
  if (typeof path !== 'string' || path.length === 0 || !Number.isSafeInteger(byteSize) || byteSize < 0) return { allowed: false, reason: 'invalid-input' };
  const normalized = path.toLowerCase();
  if (normalized.split('/').some((part) => part === 'private-sources' || part === 'source-dumps')) return { allowed: false, reason: 'restricted-source-directory' };
  const dot = normalized.lastIndexOf('.');
  const extension = dot >= 0 ? normalized.slice(dot) : '';
  if (BLOCKED_EXTENSIONS.has(extension)) return { allowed: false, reason: 'ebook-container-prohibited' };
  const limit = TEXT_LIMITS.get(extension);
  if (limit !== undefined && byteSize > limit) return { allowed: false, reason: 'text-artifact-size-limit' };
  return { allowed: true, reason: 'metadata-or-code-sized-artifact' };
}

function main() {
  let raw = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => { raw += chunk; });
  process.stdin.on('end', () => {
    const violations = [];
    for (const path of raw.split('\n').map((item) => item.replace(/\r$/, '')).filter(Boolean)) {
      const result = spawnSync('git', ['cat-file', '-s', 'HEAD:' + path], { encoding: 'utf8' });
      if (result.status !== 0) { violations.push(path + ': unable to determine committed blob size'); continue; }
      const size = Number(result.stdout.trim());
      const decision = inspectPath(path, size);
      if (!decision.allowed) violations.push(path + ': ' + decision.reason + ' (' + size + ' bytes)');
    }
    if (violations.length) {
      console.error('Hoid private-source commit guard rejected these files:');
      for (const violation of violations) console.error(' - ' + violation);
      process.exitCode = 1;
    } else console.log('Hoid private-source commit guard passed.');
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
