import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sender, smtpConfig } from '../src/services/mailer.js';
import { otpEmail } from '../src/services/emailTemplates.js';

test('smtpConfig: null without credentials (dev console mode)', () => {
  assert.equal(smtpConfig({}), null);
  assert.equal(smtpConfig({ SMTP_USER: 'a@gmail.com' }), null);
});

test('smtpConfig: Mailjet defaults; spaces and quotes are removed', () => {
  const c = smtpConfig({ SMTP_USER: ' "a@gmail.com" ', SMTP_PASS: 'abcd efgh ijkl mnop' });
  assert.deepEqual(c, { host: 'in-v3.mailjet.com', port: 587, secure: false, auth: { user: 'a@gmail.com', pass: 'abcdefghijklmnop' } });
});

test('smtpConfig: TLS mode follows the port even when SMTP_SECURE disagrees', () => {
  const base = { SMTP_USER: 'a@gmail.com', SMTP_PASS: 'x' };
  assert.equal(smtpConfig({ ...base, SMTP_PORT: '587', SMTP_SECURE: 'true' }).secure, false); // STARTTLS
  assert.equal(smtpConfig({ ...base, SMTP_PORT: '465', SMTP_SECURE: 'false' }).secure, true);
  assert.equal(smtpConfig({ ...base, SMTP_PORT: '2525', SMTP_SECURE: 'false' }).secure, false);
});

test('sender: MAIL_FROM, tolerates MAIL_FORM typo, falls back to SMTP_USER', () => {
  assert.equal(sender({ MAIL_FROM: ' "A <a@x.th>" ' }), 'A <a@x.th>');
  assert.equal(sender({ MAIL_FORM: 'B <b@x.th>' }), 'B <b@x.th>');
  assert.equal(sender({ SMTP_USER: 'key' }), 'Seatsense <key>');
});

test('otpEmail: code, ttl and purpose appear in html and text', () => {
  for (const purpose of ['register', 'reset_password']) {
    const m = otpEmail('123456', purpose, 10);
    for (const part of [m.html, m.text]) assert.match(part, /123456/);
    assert.match(m.html, /10 นาที/);
    assert.match(m.text, /10 นาที/);
  }
  assert.match(otpEmail('1', 'register', 10).html, /Sign Up/);
  assert.match(otpEmail('1', 'reset_password', 10).html, /Password Reset/);
});
