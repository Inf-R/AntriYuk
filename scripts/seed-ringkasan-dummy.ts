import * as fs from 'node:fs';
import * as path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database, TicketStatus } from '../src/types/database';

const DUMMY_PREFIX = '[DUMMY] ';
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

function loadLocalScriptEnv(): Record<string, string> {
  const envPath = path.resolve(process.cwd(), '.env.scripts');
  if (!fs.existsSync(envPath)) {
    throw new Error(
      'File .env.scripts tidak ditemukan. Salin .env.scripts.example menjadi .env.scripts terlebih dahulu.'
    );
  }

  const content = fs.readFileSync(envPath, 'utf8');
  const parsed: Record<string, string> = {};

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const eqIndex = line.indexOf('=');
    if (eqIndex === -1) {
      continue;
    }
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    parsed[key] = value;
  }

  return parsed;
}

function getTodayWibDateString(): string {
  const wibTime = new Date(Date.now() + WIB_OFFSET_MS);
  return wibTime.toISOString().slice(0, 10);
}

function shiftDate(dateStr: string, deltaDays: number): string {
  const baseUtc = new Date(`${dateStr}T00:00:00.000Z`);
  const shifted = new Date(baseUtc.getTime() + deltaDays * 24 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}

/** Membuat ISO timestamp UTC dari tanggal & jam WIB. */
function wibIso(dateStr: string, hourWib: number, minuteWib: number): string {
  const hh = String(hourWib).padStart(2, '0');
  const mm = String(minuteWib).padStart(2, '0');
  return new Date(`${dateStr}T${hh}:${mm}:00+07:00`).toISOString();
}

interface DayPlan {
  /** Offset hari dari hari ini WIB (0 = hari ini, -1 = kemarin, dst). */
  offsetDays: number;
  hourly: readonly {
    hour: number;
    done: number;
    noShow?: number;
    cancelled?: number;
    expired?: number;
    avgMinutes: number;
  }[];
}

// Pola 7 hari realistis (termasuk 2 hari lalu kosong total untuk menguji state kosong + tren 7 hari)
const WEEKLY_DUMMY_PLAN: readonly DayPlan[] = [
  {
    offsetDays: -6,
    hourly: [
      { hour: 9, done: 5, avgMinutes: 13 },
      { hour: 11, done: 7, noShow: 1, avgMinutes: 14 },
      { hour: 14, done: 6, cancelled: 1, avgMinutes: 12 },
      { hour: 16, done: 5, noShow: 1, avgMinutes: 15 },
    ],
  },
  {
    offsetDays: -5,
    hourly: [
      { hour: 9, done: 6, avgMinutes: 12 },
      { hour: 11, done: 8, noShow: 1, cancelled: 1, avgMinutes: 15 },
      { hour: 13, done: 5, avgMinutes: 13 },
      { hour: 15, done: 6, noShow: 1, avgMinutes: 14 },
    ],
  },
  {
    offsetDays: -4,
    hourly: [
      { hour: 8, done: 4, avgMinutes: 11 },
      { hour: 10, done: 9, noShow: 1, avgMinutes: 14 },
      { hour: 12, done: 8, cancelled: 1, avgMinutes: 13 },
      { hour: 15, done: 7, noShow: 1, avgMinutes: 16 },
      { hour: 17, done: 4, avgMinutes: 12 },
    ],
  },
  {
    offsetDays: -3,
    hourly: [
      { hour: 9, done: 6, avgMinutes: 12 },
      { hour: 11, done: 9, noShow: 2, avgMinutes: 15 },
      { hour: 14, done: 7, cancelled: 1, avgMinutes: 14 },
      { hour: 16, done: 5, noShow: 1, expired: 1, avgMinutes: 13 },
    ],
  },
  {
    // Sengaja dikosongkan untuk menguji tampilan "Hari Kosong" saat user geser 2 hari ke belakang
    offsetDays: -2,
    hourly: [],
  },
  {
    offsetDays: -1,
    hourly: [
      { hour: 8, done: 4, avgMinutes: 11 },
      { hour: 9, done: 6, noShow: 1, avgMinutes: 12 },
      { hour: 10, done: 9, noShow: 1, avgMinutes: 13 },
      { hour: 11, done: 8, cancelled: 1, avgMinutes: 12 },
      { hour: 13, done: 5, noShow: 1, avgMinutes: 11 },
      { hour: 15, done: 6, cancelled: 1, avgMinutes: 14 },
      { hour: 17, done: 4, noShow: 1, expired: 1, avgMinutes: 13 },
    ],
  },
  {
    // Hari ini: kaya per jam (08:00 - 18:00 WIB) dengan puncak pukul 11:00 WIB
    offsetDays: 0,
    hourly: [
      { hour: 8, done: 3, avgMinutes: 12 },
      { hour: 9, done: 5, avgMinutes: 13 },
      { hour: 10, done: 7, noShow: 1, avgMinutes: 14 },
      { hour: 11, done: 9, noShow: 1, cancelled: 1, avgMinutes: 15 },
      { hour: 12, done: 6, noShow: 1, avgMinutes: 14 },
      { hour: 13, done: 3, cancelled: 1, avgMinutes: 13 },
      { hour: 14, done: 2, noShow: 1, avgMinutes: 15 },
      { hour: 15, done: 2, avgMinutes: 12 },
      { hour: 16, done: 1, cancelled: 1, avgMinutes: 14 },
      { hour: 17, done: 1, noShow: 1, avgMinutes: 16 },
      { hour: 18, done: 0, expired: 1, avgMinutes: 14 },
    ],
  },
];

async function resolveTargetBusinesses(
  adminClient: SupabaseClient<Database>,
  businessNameFilter?: string
) {
  const { data: businesses, error } = await adminClient
    .from('businesses')
    .select('id, name, is_queue_open, updated_at')
    .order('updated_at', { ascending: false });

  if (error || !businesses || businesses.length === 0) {
    throw new Error('Tidak ditemukan data usaha di Supabase.');
  }

  if (businessNameFilter) {
    const matched = businesses.filter((b) =>
      b.name.toLowerCase().includes(businessNameFilter.toLowerCase())
    );
    if (matched.length === 0) {
      throw new Error(
        `Usaha dengan nama "${businessNameFilter}" tidak ditemukan.`
      );
    }
    return matched;
  }

  // Prioritaskan Rusdi Barbershop jika ada, jika tidak ambil usaha paling baru diperbarui
  const rusdi = businesses.find((b) =>
    b.name.toLowerCase().includes('rusdi')
  );
  if (rusdi) {
    return [rusdi];
  }
  return [businesses[0]];
}

async function clearDummyTickets(
  adminClient: SupabaseClient<Database>,
  businessId: string
): Promise<number> {
  const { data: deleted, error } = await adminClient
    .from('tickets')
    .delete()
    .eq('business_id', businessId)
    .like('guest_name', `${DUMMY_PREFIX}%`)
    .select('id');

  if (error) {
    throw new Error(`Gagal menghapus tiket dummy lama (${error.code}).`);
  }

  return deleted?.length ?? 0;
}

async function seedAnalyticsForBusiness(
  adminClient: SupabaseClient<Database>,
  businessId: string,
  businessName: string
): Promise<void> {
  const todayWib = getTodayWibDateString();
  const removed = await clearDummyTickets(adminClient, businessId);
  if (removed > 0) {
    console.log(`[Dummy Ringkasan] Membersihkan ${removed} tiket dummy lama pada "${businessName}"...`);
  }

  let totalInserted = 0;

  for (const dayPlan of WEEKLY_DUMMY_PLAN) {
    const queueDate = shiftDate(todayWib, dayPlan.offsetDays);

    if (dayPlan.hourly.length === 0) {
      console.log(`  • ${queueDate}: 0 tiket (hari kosong untuk uji empty state)`);
      continue;
    }

    // Cari atau buat queue_session untuk tanggal tersebut
    const { data: existingSession, error: sessErr } = await adminClient
      .from('queue_sessions')
      .select('id, last_number, current_number, status')
      .eq('business_id', businessId)
      .eq('queue_date', queueDate)
      .maybeSingle();

    if (sessErr) {
      throw new Error(`Gagal memeriksa sesi ${queueDate} (${sessErr.code}).`);
    }

    let sessionId = existingSession?.id;
    let startNumber = existingSession?.last_number ?? 0;

    if (!sessionId) {
      const isPast = dayPlan.offsetDays < 0;
      const { data: createdSession, error: createSessErr } = await adminClient
        .from('queue_sessions')
        .insert({
          business_id: businessId,
          queue_date: queueDate,
          status: isPast ? 'closed' : 'open',
          last_number: 0,
          current_number: 0,
          waiting_count: 0,
          opened_at: wibIso(queueDate, 8, 0),
          closed_at: isPast ? wibIso(queueDate, 19, 0) : null,
        })
        .select('id, last_number')
        .single();

      if (createSessErr || !createdSession) {
        throw new Error(
          `Gagal membuat sesi ${queueDate} (${createSessErr?.code ?? 'UNKNOWN'}).`
        );
      }

      sessionId = createdSession.id;
      startNumber = createdSession.last_number;
    }

    // Cek nomor maksimum tiket yang benar-benar ada agar tidak bentrok unique (session_id, number)
    const { data: maxTicketRow } = await adminClient
      .from('tickets')
      .select('number')
      .eq('session_id', sessionId)
      .order('number', { ascending: false })
      .limit(1)
      .maybeSingle();

    let nextNum = Math.max(startNumber, maxTicketRow?.number ?? 0) + 1;

    const rowsToInsert: Database['public']['Tables']['tickets']['Insert'][] = [];

    for (const slot of dayPlan.hourly) {
      const statuses: TicketStatus[] = [
        ...Array<TicketStatus>(slot.done).fill('done'),
        ...Array<TicketStatus>(slot.noShow ?? 0).fill('no_show'),
        ...Array<TicketStatus>(slot.cancelled ?? 0).fill('cancelled'),
        ...Array<TicketStatus>(slot.expired ?? 0).fill('expired'),
      ];

      statuses.forEach((status, idx) => {
        const ticketNum = nextNum++;
        const minuteOffset = Math.min(50, idx * 4 + 2);
        const createdIso = wibIso(queueDate, slot.hour, minuteOffset);
        const createdMs = new Date(createdIso).getTime();

        const calledIso =
          status === 'done' || status === 'no_show'
            ? new Date(createdMs + 3 * 60 * 1000).toISOString()
            : null;
        const doneIso =
          status === 'done' && calledIso
            ? new Date(
                new Date(calledIso).getTime() +
                  (slot.avgMinutes + ((idx % 3) - 1)) * 60 * 1000
              ).toISOString()
            : null;
        const cancelledIso =
          status === 'cancelled'
            ? new Date(createdMs + 5 * 60 * 1000).toISOString()
            : null;

        rowsToInsert.push({
          session_id: sessionId,
          business_id: businessId,
          customer_id: null,
          source: 'walk_in',
          guest_name: `${DUMMY_PREFIX}Tamu #${ticketNum}`,
          number: ticketNum,
          sort_key: ticketNum,
          defer_count: 0,
          status,
          created_at: createdIso,
          called_at: calledIso,
          done_at: doneIso,
          cancelled_at: cancelledIso,
          recall_count: status === 'no_show' ? 2 : 0,
        });
      });
    }

    if (rowsToInsert.length > 0) {
      const { error: insertErr } = await adminClient
        .from('tickets')
        .insert(rowsToInsert);

      if (insertErr) {
        throw new Error(
          `Gagal menyisipkan tiket dummy ${queueDate} (${insertErr.code}: ${insertErr.message}).`
        );
      }

      const finalLastNumber = nextNum - 1;
      await adminClient
        .from('queue_sessions')
        .update({ last_number: finalLastNumber })
        .eq('id', sessionId);

      totalInserted += rowsToInsert.length;
      const doneCnt = rowsToInsert.filter((r) => r.status === 'done').length;
      const nsCnt = rowsToInsert.filter((r) => r.status === 'no_show').length;
      const cancelCnt = rowsToInsert.filter((r) => r.status === 'cancelled').length;
      const expCnt = rowsToInsert.filter((r) => r.status === 'expired').length;
      console.log(
        `  • ${queueDate}: +${rowsToInsert.length} tiket (Selesai ${doneCnt}, Tidak Hadir ${nsCnt}, Batal ${cancelCnt}, Kedaluwarsa ${expCnt})`
      );
    }
  }

  console.log(
    `[Dummy Ringkasan] Selesai! Total ${totalInserted} tiket dummy ditambahkan ke "${businessName}".`
  );
  console.log(
    `[Dummy Ringkasan] Tarik ke bawah (pull-to-refresh) pada tab Ringkasan untuk melihat hasilnya.`
  );
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const isClear = args.includes('clear');
  const bizFlagIdx = args.indexOf('--business');
  const businessFilter =
    bizFlagIdx !== -1 && args[bizFlagIdx + 1] ? args[bizFlagIdx + 1] : undefined;

  const env = loadLocalScriptEnv();
  const supabaseUrl = env['SUPABASE_URL'] ?? process.env['SUPABASE_URL'] ?? '';
  const serviceRoleKey =
    env['SUPABASE_SERVICE_ROLE_KEY'] ??
    process.env['SUPABASE_SERVICE_ROLE_KEY'] ??
    '';

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      'SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diisi di .env.scripts.'
    );
  }

  const adminClient = createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const targets = await resolveTargetBusinesses(adminClient, businessFilter);

  for (const biz of targets) {
    if (isClear) {
      const removed = await clearDummyTickets(adminClient, biz.id);
      console.log(
        `[Dummy Ringkasan] ${removed} tiket dummy dihapus dari "${biz.name}".`
      );
    } else {
      await seedAnalyticsForBusiness(adminClient, biz.id, biz.name);
    }
  }
}

void main().catch((err: unknown) => {
  const msg = err instanceof Error ? err.message : String(err);
  console.error(`[Dummy Ringkasan] Gagal: ${msg}`);
  process.exit(1);
});
