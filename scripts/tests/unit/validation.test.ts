import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  businessFormSchema,
  businessSearchFilterSchema,
  changePasswordSchema,
  deleteAccountConfirmSchema,
  forgotPasswordEmailSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateDisplayNameSchema,
  verifyOtpSchema,
  walkinGuestSchema,
} from '../../../src/lib/validation.ts';

describe('validation.ts — Zod v4 schemas', () => {
  it('registerSchema menerima data valid dan menormalkan email & displayName', () => {
    const res = registerSchema.safeParse({
      displayName: '  Raka Pratama  ',
      email: '  Raka@Example.COM ',
      password: 'Password123',
      role: 'customer',
      acceptedPrivacy: true,
    });
    assert.equal(res.success, true);
    if (res.success) {
      assert.equal(res.data.displayName, 'Raka Pratama');
      assert.equal(res.data.email, 'raka@example.com');
    }
  });

  it('registerSchema menolak sandi < 8 karakter, privasi belum disetujui, dan nama > 50 karakter', () => {
    assert.equal(
      registerSchema.safeParse({
        displayName: 'Raka',
        email: 'raka@example.com',
        password: '1234567',
        role: 'owner',
        acceptedPrivacy: true,
      }).success,
      false
    );

    assert.equal(
      registerSchema.safeParse({
        displayName: 'Raka',
        email: 'raka@example.com',
        password: 'Password123',
        role: 'customer',
        acceptedPrivacy: false,
      }).success,
      false
    );

    assert.equal(
      registerSchema.safeParse({
        displayName: 'A'.repeat(51),
        email: 'raka@example.com',
        password: 'Password123',
        role: 'customer',
        acceptedPrivacy: true,
      }).success,
      false
    );
  });

  it('verifyOtpSchema mewajibkan tepat 6 digit angka', () => {
    const valid = verifyOtpSchema.safeParse({
      email: 'USER@Test.id',
      code: ' 049281 ',
    });
    assert.equal(valid.success, true);
    if (valid.success) {
      assert.equal(valid.data.email, 'user@test.id');
      assert.equal(valid.data.code, '049281');
    }

    assert.equal(
      verifyOtpSchema.safeParse({ email: 'user@test.id', code: '12345' }).success,
      false
    );
    assert.equal(
      verifyOtpSchema.safeParse({ email: 'user@test.id', code: '12AB56' }).success,
      false
    );
  });

  it('loginSchema, forgotPasswordEmailSchema, dan resetPasswordSchema memvalidasi format input', () => {
    assert.equal(
      loginSchema.safeParse({ email: 'valid@mail.com', password: 'Password1!' })
        .success,
      true
    );
    assert.equal(
      loginSchema.safeParse({ email: 'bukan-email', password: 'Password1!' })
        .success,
      false
    );

    assert.equal(
      forgotPasswordEmailSchema.safeParse({ email: 'USER@MAIL.COM' }).success,
      true
    );
    assert.equal(
      resetPasswordSchema.safeParse({
        email: 'user@mail.com',
        code: '654321',
        newPassword: 'NewPassword123',
      }).success,
      true
    );
    assert.equal(
      resetPasswordSchema.safeParse({
        email: 'user@mail.com',
        code: '65432',
        newPassword: 'short',
      }).success,
      false
    );
  });

  it('businessFormSchema menjaga rentang kategori, avgServiceMinutes (1-240), dan graceMinutes (1-30)', () => {
    const ok = businessFormSchema.safeParse({
      name: 'Klinik Sehat',
      category: 'klinik',
      address: 'Jl. Merdeka No. 1',
      avgServiceMinutes: 15,
      graceMinutes: 5,
    });
    assert.equal(ok.success, true);

    assert.equal(
      businessFormSchema.safeParse({
        name: 'A',
        category: 'klinik',
        address: '',
        avgServiceMinutes: 15,
        graceMinutes: 5,
      }).success,
      false
    );
    assert.equal(
      businessFormSchema.safeParse({
        name: 'Klinik Sehat',
        category: 'klinik',
        address: '',
        avgServiceMinutes: 241,
        graceMinutes: 5,
      }).success,
      false
    );
    assert.equal(
      businessFormSchema.safeParse({
        name: 'Klinik Sehat',
        category: 'klinik',
        address: '',
        avgServiceMinutes: 10,
        graceMinutes: 31,
      }).success,
      false
    );
  });

  it('deleteAccountConfirmSchema hanya menerima string persis HAPUS', () => {
    assert.equal(
      deleteAccountConfirmSchema.safeParse({ confirmText: 'HAPUS' }).success,
      true
    );
    assert.equal(
      deleteAccountConfirmSchema.safeParse({ confirmText: 'hapus' }).success,
      false
    );
    assert.equal(
      deleteAccountConfirmSchema.safeParse({ confirmText: 'HAPUS AKUN' }).success,
      false
    );
  });

  it('businessSearchFilterSchema, updateDisplayNameSchema, dan walkinGuestSchema memvalidasi batas panjang', () => {
    assert.equal(
      businessSearchFilterSchema.safeParse({
        search: 'Barbershop',
        category: 'semua',
      }).success,
      true
    );
    assert.equal(
      businessSearchFilterSchema.safeParse({
        search: 'x'.repeat(81),
        category: 'semua',
      }).success,
      false
    );

    assert.equal(
      updateDisplayNameSchema.safeParse({ displayName: '  Budi  ' }).success,
      true
    );
    assert.equal(
      updateDisplayNameSchema.safeParse({ displayName: '   ' }).success,
      false
    );

    assert.equal(
      walkinGuestSchema.safeParse({ guestName: 'Ibu Sari' }).success,
      true
    );
    assert.equal(
      walkinGuestSchema.safeParse({ guestName: '' }).success,
      false
    );
    assert.equal(
      walkinGuestSchema.safeParse({ guestName: 'T'.repeat(51) }).success,
      false
    );
  });

  it('changePasswordSchema memvalidasi panjang minimal 8 karakter dan kecocokan konfirmasi', () => {
    assert.equal(
      changePasswordSchema.safeParse({
        newPassword: 'PasswordBaru123',
        confirmPassword: 'PasswordBaru123',
      }).success,
      true
    );
    assert.equal(
      changePasswordSchema.safeParse({
        newPassword: 'short',
        confirmPassword: 'short',
      }).success,
      false
    );
    assert.equal(
      changePasswordSchema.safeParse({
        newPassword: 'PasswordBaru123',
        confirmPassword: 'PasswordLain123',
      }).success,
      false
    );
  });
});
