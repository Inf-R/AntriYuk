import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  redactPiiString,
  sanitizeLogPayload,
} from '../../../src/lib/logger.ts';

describe('logger.ts — sensor PII & sanitasi payload log', () => {
  it('redactPiiString menyensor email, Expo Push Token, JWT, dan header Bearer', () => {
    const raw =
      'User raka.pratama@example.com token ExponentPushToken[abc123XYZ] jwt eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abcDEF123456 auth Bearer secretToken_999';
    const redacted = redactPiiString(raw);

    assert.equal(redacted.includes('raka.pratama@example.com'), false);
    assert.equal(redacted.includes('ExponentPushToken[abc123XYZ]'), false);
    assert.equal(redacted.includes('eyJhbGciOiJIUzI1NiJ9'), false);
    assert.equal(redacted.includes('secretToken_999'), false);

    assert.ok(redacted.includes('[EMAIL_DISEMBUNYIKAN]'));
    assert.ok(redacted.includes('[PUSH_TOKEN_DISEMBUNYIKAN]'));
    assert.ok(redacted.includes('[JWT_DISEMBUNYIKAN]'));
    assert.ok(redacted.includes('Bearer [TOKEN_DISEMBUNYIKAN]'));
  });

  it('sanitizeLogPayload menyensor key sensitif secara rekursif dan menyensor Error', () => {
    const payload = {
      action: 'login',
      email: 'budi@antriyuk.id',
      password: 'Password123!',
      nested: {
        display_name: 'Budi Santoso',
        accessToken: 'abc',
        service_role: 'secret',
        safeCode: 'OK',
      },
      err: new Error('Gagal kirim ke budi@antriyuk.id'),
      items: ['ExponentPushToken[xyz987]', 42],
    };

    const sanitized = sanitizeLogPayload(payload) as Record<string, unknown>;
    assert.equal(sanitized.action, 'login');
    assert.equal(sanitized.email, '[DISEMBUNYIKAN]');
    assert.equal(sanitized.password, '[DISEMBUNYIKAN]');

    const nested = sanitized.nested as Record<string, unknown>;
    assert.equal(nested.display_name, '[DISEMBUNYIKAN]');
    assert.equal(nested.accessToken, '[DISEMBUNYIKAN]');
    assert.equal(nested.service_role, '[DISEMBUNYIKAN]');
    assert.equal(nested.safeCode, 'OK');

    const err = sanitized.err as { name: string; message: string };
    assert.equal(err.name, 'Error');
    assert.equal(err.message.includes('budi@antriyuk.id'), false);
    assert.ok(err.message.includes('[EMAIL_DISEMBUNYIKAN]'));

    const items = sanitized.items as unknown[];
    assert.equal(items[0], '[PUSH_TOKEN_DISEMBUNYIKAN]');
    assert.equal(items[1], 42);
  });

  it('sanitizeLogPayload membatasi kedalaman objek lebih dari 4 tingkat', () => {
    const deep = { a: { b: { c: { d: { e: { f: 'rahasia' } } } } } };
    const sanitized = sanitizeLogPayload(deep) as Record<string, unknown>;
    const l1 = sanitized.a as Record<string, unknown>;
    const l2 = l1.b as Record<string, unknown>;
    const l3 = l2.c as Record<string, unknown>;
    const l4 = l3.d as Record<string, unknown>;
    assert.equal(l4.e, '[OBJEK_TERLALU_DALAM]');
  });
});
