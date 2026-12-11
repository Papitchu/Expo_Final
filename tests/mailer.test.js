import { test } from 'node:test';
import assert from 'node:assert/strict';
import { smtpConfig } from '../src/services/mailer.js';

test('smtpConfig: null without credentials (dev console mode)', () => {
  assert.equal(smtpConfig({}), null);
  assert.equal(smtpConfig({ SMTP_USER: 'a@gmail.com' }), null);
});

test('smtpConfig: Gmail defaults; App Password spaces and quotes are removed', () => {
  const c = smtpConfig({ SMTP_USER: ' "a@gmail.com" ', SMTP_PASS: 'abcd efgh ijkl mnop' });
  assert.deepEqual(c, { host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: 'a@gmail.com', pass: 'abcdefghijklmnop' } });
});

test('smtpConfig: TLS mode follows the port even when SMTP_SECURE disagrees', () => {
  const base = { SMTP_USER: 'a@gmail.com', SMTP_PASS: 'x' };
  assert.equal(smtpConfig({ ...base, SMTP_PORT: '587', SMTP_SECURE: 'true' }).secure, false); // STARTTLS
  assert.equal(smtpConfig({ ...base, SMTP_PORT: '465', SMTP_SECURE: 'false' }).secure, true);
  assert.equal(smtpConfig({ ...base, SMTP_PORT: '2525', SMTP_SECURE: 'false' }).secure, false);
});
