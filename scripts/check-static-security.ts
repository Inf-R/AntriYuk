import * as fs from 'node:fs';
import * as path from 'node:path';

interface CheckResult {
  name: string;
  passed: boolean;
  detail: string;
}

function collectTsFiles(dirPath: string): string[] {
  if (!fs.existsSync(dirPath)) {
    return [];
  }
  const results: string[] = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTsFiles(fullPath));
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

function runStaticSecurityChecks(): void {
  const rootDir = process.cwd();
  const checks: CheckResult[] = [];

  // 1. Baca semua file migrasi SQL
  const migrationsDir = path.resolve(rootDir, 'supabase', 'migrations');
  const migrationFiles = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  const prefixMap = new Map<string, string[]>();
  for (const file of migrationFiles) {
    const prefixMatch = /^(\d+)_/.exec(file);
    if (prefixMatch?.[1]) {
      const list = prefixMap.get(prefixMatch[1]) ?? [];
      list.push(file);
      prefixMap.set(prefixMatch[1], list);
    }
  }
  const duplicatePrefixes = Array.from(prefixMap.entries()).filter(
    ([, files]) => files.length > 1
  );

  checks.push({
    name: 'Prefix nomor migrasi SQL unik',
    passed: duplicatePrefixes.length === 0,
    detail:
      duplicatePrefixes.length === 0
        ? `${migrationFiles.length} file migrasi memiliki prefix unik`
        : `Duplikat prefix: ${duplicatePrefixes
            .map(([p, f]) => `${p} (${f.join(', ')})`)
            .join('; ')}`,
  });

  const combinedSql = migrationFiles
    .map((f) => fs.readFileSync(path.join(migrationsDir, f), 'utf8'))
    .join('\n');

  // 2. Setiap CREATE TABLE public.* wajib mengaktifkan RLS
  const tableRegex =
    /create\s+table\s+(?:if\s+not\s+exists\s+)?public\.([a-z0-9_]+)/gi;
  const tables: string[] = [];
  let tMatch: RegExpExecArray | null = null;
  while ((tMatch = tableRegex.exec(combinedSql)) !== null) {
    if (tMatch[1]) {
      tables.push(tMatch[1].toLowerCase());
    }
  }
  const tablesWithoutRls = tables.filter((tableName) => {
    const rlsRegex = new RegExp(
      `alter\\s+table\\s+public\\.${tableName}\\s+enable\\s+row\\s+level\\s+security`,
      'i'
    );
    return !rlsRegex.test(combinedSql);
  });

  checks.push({
    name: 'Seluruh tabel public mengaktifkan RLS',
    passed: tables.length > 0 && tablesWithoutRls.length === 0,
    detail:
      tablesWithoutRls.length === 0
        ? `${tables.length}/${tables.length} tabel mengaktifkan RLS`
        : `Tabel tanpa RLS: ${tablesWithoutRls.join(', ')}`,
  });

  // 3. Setiap fungsi RPC public.* wajib SECURITY DEFINER, SET search_path = '', & tidak di-GRANT ke anon/public
  const fnHeaderRegex =
    /create\s+(?:or\s+replace\s+)?function\s+public\.([a-z0-9_]+)\s*\([\s\S]*?\bas\s+\$\$/gi;
  const publicFunctions = new Set<string>();
  const insecureFunctions: string[] = [];

  let fnMatch: RegExpExecArray | null = null;
  while ((fnMatch = fnHeaderRegex.exec(combinedSql)) !== null) {
    const fnName = fnMatch[1]?.toLowerCase() ?? '';
    const header = fnMatch[0];
    if (!fnName) {
      continue;
    }
    publicFunctions.add(fnName);

    const hasSecurityDefiner = /security\s+definer/i.test(header);
    const hasEmptySearchPath = /set\s+search_path\s*=\s*''/i.test(header);

    if (!hasSecurityDefiner || !hasEmptySearchPath) {
      insecureFunctions.push(fnName);
    }
  }

  const badGrantRegex =
    /grant\s+execute\s+on\s+(?:function\s+public\.[a-z0-9_]+|all\s+functions\s+in\s+schema\s+public)[^;]*\b(?:anon|public)\b/gi;
  const badGrants = combinedSql.match(badGrantRegex) ?? [];

  checks.push({
    name: 'Seluruh fungsi public.* memakai SECURITY DEFINER & search_path aman',
    passed: publicFunctions.size > 0 && insecureFunctions.length === 0,
    detail:
      insecureFunctions.length === 0
        ? `${publicFunctions.size}/${publicFunctions.size} fungsi public aman`
        : `Fungsi bermasalah: ${insecureFunctions.join(', ')}`,
  });

  checks.push({
    name: 'Tidak ada GRANT EXECUTE fungsi public.* ke anon atau public',
    passed: badGrants.length === 0,
    detail:
      badGrants.length === 0
        ? '0 grant eksekusi ke anon/public'
        : `Ditemukan grant terlarang: ${badGrants.join(' | ')}`,
  });

  // 4 & 5. Periksa kode klien app/ dan src/
  const clientFiles = [
    ...collectTsFiles(path.resolve(rootDir, 'app')),
    ...collectTsFiles(path.resolve(rootDir, 'src')),
  ];

  const serviceRoleHits: string[] = [];
  const rawConsoleHits: string[] = [];

  for (const filePath of clientFiles) {
    const relPath = path.relative(rootDir, filePath).replace(/\\/g, '/');
    const content = fs.readFileSync(filePath, 'utf8');

    if (
      relPath !== 'src/lib/logger.ts' &&
      /SUPABASE_SERVICE_ROLE_KEY|service_role/i.test(content)
    ) {
      serviceRoleHits.push(relPath);
    }

    if (
      relPath !== 'src/lib/logger.ts' &&
      /\bconsole\.(log|info|debug|warn|error)\s*\(/.test(content)
    ) {
      rawConsoleHits.push(relPath);
    }
  }

  checks.push({
    name: 'Tidak ada kunci service_role di kode klien (app/ & src/)',
    passed: serviceRoleHits.length === 0,
    detail:
      serviceRoleHits.length === 0
        ? `${clientFiles.length} file klien bersih`
        : `Temuan di: ${serviceRoleHits.join(', ')}`,
  });

  checks.push({
    name: 'Tidak ada console.* mentah di kode klien (kecuali logger.ts)',
    passed: rawConsoleHits.length === 0,
    detail:
      rawConsoleHits.length === 0
        ? `${clientFiles.length} file klien bersih`
        : `Temuan di: ${rawConsoleHits.join(', ')}`,
  });

  // 6. Periksa hardening Android di app.json
  const appJson = JSON.parse(
    fs.readFileSync(path.resolve(rootDir, 'app.json'), 'utf8')
  ) as {
    expo?: {
      android?: {
        allowBackup?: boolean;
        blockedPermissions?: string[];
      };
    };
  };

  const allowBackupDisabled = appJson.expo?.android?.allowBackup === false;
  const blocked = new Set(appJson.expo?.android?.blockedPermissions ?? []);
  const requiredBlocked = [
    'android.permission.CAMERA',
    'android.permission.ACCESS_FINE_LOCATION',
    'android.permission.READ_CONTACTS',
  ];
  const missingBlocked = requiredBlocked.filter((perm) => !blocked.has(perm));

  checks.push({
    name: 'Hardening Android app.json (allowBackup=false & blockedPermissions)',
    passed: allowBackupDisabled && missingBlocked.length === 0,
    detail:
      allowBackupDisabled && missingBlocked.length === 0
        ? 'allowBackup=false dan izin sensitif terblokir'
        : `allowBackup=${String(appJson.expo?.android?.allowBackup)}, missing=${missingBlocked.join(', ')}`,
  });

  for (const check of checks) {
    console.log(
      `[Static Security] ${check.passed ? 'LULUS' : 'GAGAL'} — ${check.name}: ${check.detail}`
    );
  }

  const allPassed = checks.every((c) => c.passed);
  if (!allPassed) {
    process.exit(1);
  }
}

runStaticSecurityChecks();
