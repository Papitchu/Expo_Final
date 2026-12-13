// Bilingual coverage (client/src/i18n). Thai is the source text and the dictionary key; this
// suite fails when:
//   - Thai copy in client/src is not wrapped in t() / t`…` (so it could never be translated),
//   - a key the client uses, or a message the API / shared code can send, has no English entry,
//   - an English entry drops or invents a {n} placeholder.
// Lines marked `i18n-ignore` are exempt (e.g. the language switch, which names each language in
// itself). Email templates are Thai by design and are not checked.
//
//   I18N_DUMP=missing.json node --test tests/i18n.test.js   writes the missing keys as JSON
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import EN from '../client/src/i18n/en.js';

const require = createRequire(import.meta.url);
const ts = require('../client/node_modules/typescript');

const ROOT = path.resolve(import.meta.dirname, '..');
const THAI = /[฀-๿]/;

function files(dir, re) {
  return fs.readdirSync(dir, { recursive: true }).map((f) => path.join(dir, f)).filter((f) => re.test(f));
}

/** Key for a template: `a ${x} b` → 'a {0} b'. */
function templateKey(node, sf) {
  if (ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  let key = node.head.text;
  node.templateSpans.forEach((span, i) => { key += `{${i}}${span.literal.text}`; });
  return key;
}

// t(…) translates; tk(…) only marks a key kept in a module-level constant (translated where shown).
function isT(expr) {
  return expr && ts.isIdentifier(expr) && (expr.text === 't' || expr.text === 'tk');
}

/** Thai literals in a file: { key, covered, line }. covered = inside t(…) / t`…`. */
function scan(file) {
  const src = fs.readFileSync(file, 'utf8');
  const kind = file.endsWith('x') ? (file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.JSX) : file.endsWith('.ts') ? ts.ScriptKind.TS : ts.ScriptKind.JS;
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, kind);
  const lines = src.split('\n');
  const out = [];
  const keys = new Set();
  const visit = (node, covered) => {
    let cover = covered;
    if (ts.isCallExpression(node) && isT(node.expression)) {
      const [first] = node.arguments;
      if (first && (ts.isStringLiteral(first) || ts.isNoSubstitutionTemplateLiteral(first))) keys.add(first.text);
      cover = true;
    }
    if (ts.isTaggedTemplateExpression(node) && isT(node.tag)) {
      keys.add(templateKey(node.template, sf));
      cover = true;
    }
    const thaiText =
      (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) ? node.text
        : ts.isTemplateExpression(node) ? templateKey(node, sf)
          : ts.isJsxText(node) ? node.text.trim()
            : null;
    if (thaiText && THAI.test(thaiText) && !ts.isImportDeclaration(node.parent)) {
      const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line;
      if (!lines[line].includes('i18n-ignore')) out.push({ key: thaiText, covered: cover, line: line + 1 });
    }
    ts.forEachChild(node, (child) => visit(child, cover));
  };
  visit(sf, false);
  return { literals: out, keys };
}

const clientFiles = files(path.join(ROOT, 'client/src'), /\.(jsx?|tsx?)$/).filter((f) => !f.includes(`${path.sep}i18n${path.sep}`));
// Text the API and shared/ code can put on screen (errors, labels); the client translates it with t().
const serverFiles = [
  ...files(path.join(ROOT, 'src'), /\.js$/).filter((f) => !f.endsWith('emailTemplates.js')),
  ...files(path.join(ROOT, 'shared'), /\.js$/),
];

const scans = new Map([...clientFiles, ...serverFiles].map((f) => [f, scan(f)]));
const placeholders = (s) => [...s.matchAll(/\{(\d+)\}/g)].map((m) => m[1]).sort().join(',');

test('every piece of Thai copy in client/src goes through t()', () => {
  const bare = clientFiles.flatMap((f) => scans.get(f).literals.filter((l) => !l.covered)
    .map((l) => `${path.relative(ROOT, f)}:${l.line} ${l.key}`));
  assert.deepEqual(bare, [], `Wrap these in t():\n${bare.join('\n')}`);
});

test('every key has an English translation', () => {
  const needed = new Set();
  for (const f of clientFiles) for (const k of scans.get(f).keys) if (THAI.test(k)) needed.add(k);
  for (const f of serverFiles) for (const l of scans.get(f).literals) needed.add(l.key);
  const missing = [...needed].filter((k) => !Object.hasOwn(EN, k)).sort();
  if (process.env.I18N_DUMP) fs.writeFileSync(process.env.I18N_DUMP, JSON.stringify(missing, null, 1));
  assert.deepEqual(missing, [], `${missing.length} keys missing from client/src/i18n/en.js`);
});

test('English entries keep the placeholders of their key', () => {
  const bad = Object.entries(EN).filter(([k, v]) => placeholders(k) !== placeholders(v)).map(([k, v]) => `${k} → ${v}`);
  assert.deepEqual(bad, []);
  const thai = Object.entries(EN).filter(([, v]) => THAI.test(v)).map(([k]) => k);
  assert.deepEqual(thai, [], 'English entries must not contain Thai');
});
