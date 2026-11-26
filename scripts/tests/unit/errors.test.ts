import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getFriendlyErrorMessage,
  isEmailNotConfirmedError,
  isNetworkError,
  type RpcErrorCode,
} from '../../../src/lib/errors.ts';

describe('errors.ts — pemetaan error RPC, Auth, DB, dan jaringan', () => {
  it('memetakan seluruh 20 kode RpcErrorCode menjadi pesan ramah non-teknis', () => {
    const allCodes: RpcErrorCode[] = [
      'QUEUE_CLOSED',
      'ALREADY_HAS_TICKET',
      'RATE_LIMITED',
      'TOO_MANY_NO_SHOWS',
      'DEFER_LIMIT',
      'NOTHING_BEHIND',
      'CANNOT_CANCEL',
      'CANNOT_DEFER',
      'CANNOT_MARK_NO_SHOW',
      'CANNOT_FINISH',
      'NOT_OWNER',
      'ONLY_CUSTOMER',
      'TICKET_NOT_FOUND',
      'INVALID_OUTCOME',
      'INVALID_TOKEN',
      'UNAUTHENTICATED',
      'INVALID_GUEST_NAME',
      'CANNOT_RECALL',
      'RECALL_LIMIT',
      'RECALL_COOLDOWN',
    ];

    for (const code of allCodes) {
      const msg = getFriendlyErrorMessage({ message: code });
      assert.ok(msg.length > 0, `Pesan untuk ${code} tidak boleh kosong`);
      assert.notEqual(msg, code, `Pesan untuk ${code} harus diterjemahkan`);
      assert.notEqual(
        msg,
        'Terjadi kendala saat memproses permintaan Anda. Silakan coba beberapa saat lagi.',
        `${code} tidak boleh jatuh ke fallback generik`
      );
    }
  });

  it('memetakan error Supabase Auth & Postgres/PostgREST dengan akurat', () => {
    assert.equal(
      getFriendlyErrorMessage({
        code: 'invalid_credentials',
        message: 'Invalid login credentials',
      }),
      'Email atau kata sandi yang Anda masukkan salah.'
    );
    assert.equal(
      getFriendlyErrorMessage({
        code: 'email_not_confirmed',
        message: 'Email not confirmed',
      }),
      'Email Anda belum diverifikasi. Silakan masukkan kode 6 angka yang dikirim ke email Anda.'
    );
    assert.equal(
      getFriendlyErrorMessage({
        code: 'otp_expired',
        message: 'Token has expired or is invalid',
      }),
      'Kode verifikasi salah atau sudah kedaluwarsa. Silakan periksa kembali atau kirim ulang kode baru.'
    );
    assert.equal(
      getFriendlyErrorMessage({
        code: 'over_email_send_rate_limit',
        message: 'For security purposes, you can only request this after 60 seconds',
      }),
      'Terlalu banyak percobaan, coba lagi nanti'
    );
    assert.equal(
      getFriendlyErrorMessage({
        code: 'user_already_exists',
        message: 'User already registered',
      }),
      'Alamat email ini sudah terdaftar. Silakan masuk atau gunakan fitur lupa kata sandi.'
    );
    assert.equal(
      getFriendlyErrorMessage({
        code: 'same_password',
        message: 'New password should be different from the old password',
      }),
      'Kata sandi baru harus berbeda dari kata sandi sebelumnya.'
    );
    assert.equal(
      getFriendlyErrorMessage({
        code: 'weak_password',
        message: 'Password should be at least 8 characters',
      }),
      'Kata sandi terlalu lemah. Gunakan minimal 8 karakter.'
    );
    assert.equal(
      getFriendlyErrorMessage({
        code: '23505',
        message: 'duplicate key value violates unique constraint "businesses_owner_id_key"',
      }),
      'Akun Anda sudah memiliki usaha yang terdaftar.'
    );
    assert.equal(
      getFriendlyErrorMessage({
        code: 'pgrst116',
        message: 'JSON object requested, multiple (or no) rows returned',
      }),
      'Data tidak ditemukan'
    );
  });

  it('mendeteksi isNetworkError dan isEmailNotConfirmedError dengan benar', () => {
    const abortErr = new Error('The operation was aborted');
    abortErr.name = 'AbortError';
    assert.equal(isNetworkError(abortErr), true);

    const timeoutErr = new Error('Timed out');
    timeoutErr.name = 'TimeoutError';
    assert.equal(isNetworkError(timeoutErr), true);

    assert.equal(isNetworkError(new Error('Network request failed')), true);
    assert.equal(isNetworkError({ message: 'Failed to fetch' }), true);
    assert.equal(isNetworkError({ code: 'NOT_OWNER', message: 'NOT_OWNER' }), false);

    assert.equal(
      isEmailNotConfirmedError({ code: 'email_not_confirmed', message: '' }),
      true
    );
    assert.equal(
      isEmailNotConfirmedError({ message: 'Email not confirmed' }),
      true
    );
    assert.equal(
      isEmailNotConfirmedError({ code: 'invalid_credentials', message: 'bad' }),
      false
    );
  });

  it('menyembunyikan error teknis tak dikenal dengan pesan fallback ramah', () => {
    const msg = getFriendlyErrorMessage(
      new Error('SQLITE_CONSTRAINT: internal table xyz failed')
    );
    assert.equal(
      msg,
      'Terjadi kendala saat memproses permintaan Anda. Silakan coba beberapa saat lagi.'
    );
  });
});
