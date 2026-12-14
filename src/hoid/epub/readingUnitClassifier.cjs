'use strict';
const { createHash } = require('node:crypto');

const LABEL_RULES = Object.freeze([
  ['prologue', /^(prologue|pr[oó]logo)$/i],
  ['epilogue', /^(epilogue|ep[ií]logo)$/i],
  ['interlude', /^(interlude|interludio)$/i],
  ['appendix', /^(appendix|appendices|ap[eé]ndice|anexo)$/i],
  ['part', /^(part|parte)\s+(?:[ivxlcdm]+|\d+)$/i],
  ['chapter', /^(chapter|cap[ií]tulo)\s+(?:\d+|[ivxlcdm]+)(?:\b.*)?$/i]
]);

function classifyLabel(label) {
  if (typeof label !== 'string' || !label.trim()) return 'unclassified';
  const value = label.trim().replace(/\s+/g, ' ');
  for (const [kind, pattern] of LABEL_RULES) if (pattern.test(value)) return kind;
  return 'unclassified';
}

function stableId(editionId, target, ordinal) {
  const identity = [editionId, target.path, target.fragment || '', String(ordinal)].join('\u001f');
  return 'unit_' + createHash('sha256').update(identity).digest('hex').slice(0, 24);
}

function classifyReadingUnits({ editionId, navigation, spine }) {
  if (typeof editionId !== 'string' || !editionId.trim() ||
      !navigation || !Array.isArray(navigation.entries) || !Array.isArray(spine)) {
    throw new TypeError('Invalid reading-unit classifier input');
  }
  const spineByPath = new Map();
  for (const item of spine) {
    if (!item || typeof item.path !== 'string' || !Number.isInteger(item.index) || spineByPath.has(item.path)) {
      throw new TypeError('Invalid or duplicate spine item');
    }
    spineByPath.set(item.path, item);
  }
  const units = [];
  const seen = new Set();
  function visit(nodes, parentId = null) {
    for (const node of nodes) {
      if (!node || !Array.isArray(node.children)) throw new TypeError('Malformed navigation node');
      let currentParent = parentId;
      if (node.target) {
        const target = node.target;
        const spineItem = spineByPath.get(target.path);
        if (!spineItem || target.spineIndex !== spineItem.index || target.linear !== spineItem.linear) {
          throw new Error('NAVIGATION_SPINE_MISMATCH');
        }
        const key = target.path + '#' + (target.fragment || '');
        if (seen.has(key)) throw new Error('DUPLICATE_READING_TARGET');
        seen.add(key);
        const ordinal = units.length;
        const id = stableId(editionId, target, ordinal);
        const unit = Object.freeze({
          id, editionId, ordinal, label: typeof node.label === 'string' ? node.label.trim() : null,
          kind: classifyLabel(node.label), path: target.path, fragment: target.fragment || null,
          spineIndex: spineItem.index, linear: spineItem.linear,
          classificationBasis: 'navigation-label-only'
        });
        units.push(unit);
        currentParent = id;
      }
      visit(node.children, currentParent);
    }
  }
  visit(navigation.entries);
  return Object.freeze({ editionId, units: Object.freeze(units), count: units.length,
    classificationPolicy: 'conservative-no-position-inference' });
}

module.exports = { classifyReadingUnits, classifyLabel };
