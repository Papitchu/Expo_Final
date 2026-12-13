// Client display names: English when set and the UI is English, Thai otherwise, never blank;
// search text holds both languages; map-pin codes stay the same in both languages.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { setLang } = await import('../client/src/i18n/index.js');
const { buildingName, localName, nameSearchText, placeName } = await import('../client/src/i18n/names.js');
const { buildingCode } = await import('../client/src/utils/buildingCode.js');

const space = { name: 'ห้องอ่านหนังสือกลาง', nameEn: 'Main Reading Room', building: 'หอสมุด', buildingEn: 'Central Library' };
const thaiOnly = { name: 'โซนเงียบ', nameEn: null, building: 'อาคารเรียนรวม 2', buildingEn: '' };

test('Thai mode shows the Thai names', () => {
  setLang('th');
  assert.equal(placeName(space), 'ห้องอ่านหนังสือกลาง');
  assert.equal(buildingName(space), 'หอสมุด');
});

test('English mode shows the English names, and switching back restores Thai', () => {
  setLang('en');
  assert.equal(placeName(space), 'Main Reading Room');
  assert.equal(buildingName(space), 'Central Library');
  setLang('th');
  assert.equal(placeName(space), 'ห้องอ่านหนังสือกลาง');
});

test('English mode falls back to the Thai name when no English name is set (null, empty, blank)', () => {
  setLang('en');
  assert.equal(placeName(thaiOnly), 'โซนเงียบ');
  assert.equal(buildingName(thaiOnly), 'อาคารเรียนรวม 2');
  assert.equal(localName('หอสมุด', '   '), 'หอสมุด');
  assert.equal(placeName(undefined), '', 'a missing record renders empty, not "undefined"');
  setLang('th');
});

test('search text holds both languages', () => {
  const text = nameSearchText(space);
  for (const q of ['reading room', 'central library', 'ห้องอ่าน', 'หอสมุด']) assert.ok(text.includes(q), q);
  assert.equal(nameSearchText(thaiOnly), 'โซนเงียบ อาคารเรียนรวม 2');
});

test('map-pin codes are stable across languages and use the English name for Thai-only names', () => {
  assert.equal(buildingCode('หอสมุด', 'Central Library'), 'LIB', 'known buildings keep their code');
  assert.equal(buildingCode('อาคารวิศววัฒนะ', 'Engineering Innovation Building'), 'EI');
  assert.equal(buildingCode('อาคารวิศววัฒนะ'), 'วิ', 'no English name: Thai letters as before');
  assert.equal(buildingCode('อาคาร LX 2', 'Learning Exchange 2'), 'L2', 'Latin words in the Thai name win (initials + number)');
});
