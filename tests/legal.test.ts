import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LEGAL_CONTACT, LEGAL_UPDATED_AT, privacyPolicy, termsOfUse } from '../src/data/legal';
import { ROOM_TTL_MS, roomExpiry } from '../src/online/firebase/roomService';

const root = join(__dirname, '..', '..');

for (const doc of [privacyPolicy, termsOfUse]) {
  test(`${doc.title}: the public copy in docs/ matches the app`, () => {
    const markdown = readFileSync(join(root, 'docs', `${doc.id}.md`), 'utf8').replace(/\r\n/g, '\n');
    assert.ok(markdown.includes(doc.intro), 'intro');
    assert.ok(markdown.includes(LEGAL_UPDATED_AT), 'date');
    for (const section of doc.sections) {
      assert.ok(markdown.includes(`## ${section.title}`), section.title);
      for (const paragraph of section.paragraphs) assert.ok(markdown.includes(paragraph), paragraph.slice(0, 40));
    }
  });
}

test('privacy policy names the controller and a contact e-mail', () => {
  const text = JSON.stringify(privacyPolicy);
  assert.ok(text.includes(LEGAL_CONTACT.name));
  assert.match(LEGAL_CONTACT.email, /^[^@\s]+@[^@\s]+\.[a-z]+$/);
  assert.ok(text.includes(LEGAL_CONTACT.email));
});

test('online rooms expire about a day after the last write', () => {
  assert.equal(ROOM_TTL_MS, 24 * 60 * 60 * 1000);
  const now = Date.UTC(2026, 11, 16);
  assert.equal(roomExpiry(now).toMillis(), now + ROOM_TTL_MS);
});
