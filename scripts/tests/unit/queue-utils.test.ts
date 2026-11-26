import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  escapeIlikePattern,
  formatQueueCallAnnouncement,
  formatWibDateLabel,
  formatWibDateTime,
  formatWibHourMinute,
  formatWibTimeOnly,
  getTodayWibDateString,
  shiftWibDateString,
} from '../../../src/lib/queueUtils.ts';

describe('queueUtils.ts — utilitas tanggal WIB, pencarian, dan TTS', () => {
  it('getTodayWibDateString memotong pergantian hari tepat pukul 00:00 WIB (17:00 UTC)', () => {
    const beforeMidnightWib = new Date('2026-11-24T16:59:59.000Z'); // 23:59:59 WIB
    const atMidnightWib = new Date('2026-11-24T17:00:00.000Z'); // 00:00:00 WIB hari berikutnya

    assert.equal(getTodayWibDateString(beforeMidnightWib), '2026-11-24');
    assert.equal(getTodayWibDateString(atMidnightWib), '2026-11-25');
  });

  it('shiftWibDateString menggeser tanggal dengan benar lintas bulan dan tahun', () => {
    assert.equal(shiftWibDateString('2026-12-31', 1), '2027-01-01');
    assert.equal(shiftWibDateString('2026-03-01', -1), '2026-02-28');
    assert.equal(shiftWibDateString('2026-11-24', -6), '2026-11-18');
  });

  it('formatWibDateLabel, formatWibTimeOnly, formatWibDateTime, dan formatWibHourMinute memformat WIB dengan tepat', () => {
    assert.equal(formatWibDateLabel('2026-11-10'), 'Selasa, 10 Nov 2026');
    assert.equal(formatWibDateLabel('bukan-tanggal'), 'bukan-tanggal');

    const iso = '2026-11-24T07:05:00.000Z'; // 14:05 WIB
    assert.equal(formatWibTimeOnly(iso), '14:05 WIB');
    assert.equal(formatWibDateTime(iso), '24 Nov 2026, 14:05 WIB');
    assert.equal(formatWibHourMinute(iso), '14:05');

    assert.equal(formatWibTimeOnly('invalid'), '-');
    assert.equal(formatWibDateTime('invalid'), '-');
    assert.equal(formatWibHourMinute(null), '--:--');
    assert.equal(formatWibHourMinute('invalid'), '--:--');
  });

  it('escapeIlikePattern men-escape karakter wildcard Postgres %, _, dan \\', () => {
    assert.equal(
      escapeIlikePattern('Klinik 100% _Sehat\\Plus'),
      'Klinik 100\\% \\_Sehat\\\\Plus'
    );
    assert.equal(escapeIlikePattern('Barbershop Rapi'), 'Barbershop Rapi');
  });

  it('formatQueueCallAnnouncement menyusun kalimat panggilan dan memakai fallback saat nama kosong', () => {
    assert.equal(
      formatQueueCallAnnouncement(12, '  Ibu Sari  '),
      'Nomor antrean 12, atas nama Ibu Sari, silakan menuju loket.'
    );
    assert.equal(
      formatQueueCallAnnouncement(3, '   '),
      'Nomor antrean 3, atas nama Pelanggan, silakan menuju loket.'
    );
  });
});
