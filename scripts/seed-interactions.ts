import { createClient } from "@supabase/supabase-js";
import {
  readFileSync,
  readdirSync,
  writeFileSync,
  existsSync,
  mkdirSync,
} from "fs";
import { join } from "path";
import { parse } from "csv-parse/sync";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const DATA_DIR = join(process.cwd(), "scripts", "data");
const CACHE_DIR = join(process.cwd(), "scripts", "cache");
const LOG_DIR = join(process.cwd(), "scripts", "logs");
const BATCH_SIZE = 500;
const RXNORM_BASE = "https://rxnav.nlm.nih.gov/REST";

// Minimum RxNorm approximateTerm score (0-100ish, higher = more confident)
// to trust an unmatched name as an accurate drug bridge. Anything below this
// is treated as unresolved rather than risking a wrong drug-drug pairing.
const APPROX_MATCH_MIN_SCORE = 80;

const RXCUI_CACHE_FILE = join(CACHE_DIR, "rxcui-resolutions.json");
const BRIDGED_LOG_FILE = join(LOG_DIR, "bridged-matches.json");
const STRIPPED_LOG_FILE = join(LOG_DIR, "route-suffix-matches.json");
const UNMATCHED_LOG_FILE = join(LOG_DIR, "unmatched-names.json");
const FAILED_BATCHES_FILE = join(LOG_DIR, "failed-batches.json");

interface DDInterRow {
  DDInterID_A: string;
  Drug_A: string;
  DDInterID_B: string;
  Drug_B: string;
  Level: string;
}

interface DrugLookup {
  id: string;
  name: string;
  rxcui: string | null;
}

interface RxnormResolution {
  rxcui: string;
  score: number;
  matchedName: string;
}

interface BridgedMatch {
  sourceName: string;
  rxcui: string;
  score: number;
  matchedName: string;
  resolvedDrugId: string;
}

interface StrippedMatch {
  sourceName: string;
  baseName: string;
  resolvedDrugId: string;
}

function normalizeSeverity(level: string): string {
  const lower = level.trim().toLowerCase();
  if (lower === "major") return "major";
  if (lower === "moderate") return "moderate";
  if (lower === "minor") return "minor";
  return "unknown";
}

/**
 * Strips a trailing parenthetical qualifier from a drug name, e.g.
 * "Hydrocortisone (topical)" -> "Hydrocortisone". DDInter names some
 * route-specific formulations as distinct entries, while our `drugs` table
 * (seeded from RxNorm ingredient/brand names) only tracks the base
 * ingredient. This is a deliberate simplification: we treat route variants
 * as referring to the same underlying drug for interaction-matching
 * purposes, since our schema doesn't model per-route formulations as
 * separate entities. This trades some route-specific clinical nuance
 * (e.g. topical vs oral systemic absorption differences) for meaningfully
 * broader interaction coverage. Every match made this way is logged to
 * STRIPPED_LOG_FILE for transparency/audit.
 */
function stripParentheticalSuffix(name: string): string | null {
  const match = name.match(/^(.*?)\s*\([^)]*\)\s*$/);
  if (!match) return null;
  const base = match[1].trim();
  return base.length > 0 ? base : null;
}

function chunk<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

function ensureDirs() {
  for (const dir of [CACHE_DIR, LOG_DIR]) {
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  }
}

function loadCache(): Map<string, RxnormResolution> {
  if (!existsSync(RXCUI_CACHE_FILE)) return new Map();
  try {
    const raw = JSON.parse(readFileSync(RXCUI_CACHE_FILE, "utf-8"));
    return new Map(Object.entries(raw));
  } catch {
    console.warn("  could not parse rxcui cache, starting fresh");
    return new Map();
  }
}

function saveCache(cache: Map<string, RxnormResolution>) {
  const obj = Object.fromEntries(cache);
  writeFileSync(RXCUI_CACHE_FILE, JSON.stringify(obj, null, 2));
}

async function loadDrugMaps(): Promise<{
  nameToId: Map<string, string>;
  rxcuiToId: Map<string, string>;
}> {
  console.log("Loading all drugs for matching...");
  const nameToId = new Map<string, string>();
  const rxcuiToId = new Map<string, string>();

  let from = 0;
  const pageSize = 1000;
  let done = false;

  while (!done) {
    const { data, error } = await supabase
      .from("drugs")
      .select("id, name, rxcui")
      .range(from, from + pageSize - 1);

    if (error) throw error;
    if (!data || data.length === 0) {
      done = true;
      break;
    }

    for (const drug of data as DrugLookup[]) {
      nameToId.set(drug.name.toLowerCase().trim(), drug.id);
      if (drug.rxcui) rxcuiToId.set(drug.rxcui, drug.id);
    }

    from += pageSize;
    if (data.length < pageSize) done = true;
  }

  console.log(`  -> loaded ${nameToId.size} names, ${rxcuiToId.size} rxcuis`);
  return { nameToId, rxcuiToId };
}

function readAllCsvRows(): DDInterRow[] {
  const files = readdirSync(DATA_DIR).filter((f) => f.endsWith(".csv"));
  console.log(`Found ${files.length} CSV files:`, files);

  const allRows: DDInterRow[] = [];

  for (const file of files) {
    const content = readFileSync(join(DATA_DIR, file), "utf-8");
    const rows: DDInterRow[] = parse(content, {
      columns: true,
      skip_empty_lines: true,
    });
    console.log(`  ${file}: ${rows.length} rows`);
    allRows.push(...rows);
  }

  return allRows;
}

/**
 * Pass over every unique raw name in the source data. For any name that
 * doesn't match directly, try stripping a trailing route/form qualifier
 * and matching the base ingredient instead. Matches found this way are
 * added directly into nameToId (so all later lookups just work) and
 * logged separately from RxNorm bridges for transparency.
 */
function applyRouteSuffixStripping(
  allNames: Set<string>,
  nameToId: Map<string, string>
): StrippedMatch[] {
  const strippedMatches: StrippedMatch[] = [];

  for (const name of allNames) {
    const lower = name.toLowerCase();
    if (nameToId.has(lower)) continue; // already matches directly

    const base = stripParentheticalSuffix(name);
    if (!base) continue;

    const baseLower = base.toLowerCase();
    const baseId = nameToId.get(baseLower);
    if (!baseId) continue;

    nameToId.set(lower, baseId);
    strippedMatches.push({
      sourceName: name,
      baseName: base,
      resolvedDrugId: baseId,
    });
  }

  return strippedMatches;
}

async function fetchWithRetry(
  url: string,
  retries = 3,
  backoffMs = 500
): Promise<Response | null> {
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const res = await fetch(url);
      if (res.ok) return res;
      if (res.status !== 429 && res.status < 500) return res;
    } catch {
      // network error, fall through to retry
    }
    if (attempt < retries - 1) {
      await new Promise((r) => setTimeout(r, backoffMs * Math.pow(2, attempt)));
    }
  }
  return null;
}

/**
 * Resolves a DDInter drug name to an RxNorm rxcui: exact lookup first
 * (fast, precise, always trusted), then approximate/spelling-tolerant
 * matching as a fallback. Approximate matches are ONLY trusted if RxNorm's
 * own confidence score clears APPROX_MATCH_MIN_SCORE -- below that, we
 * treat the name as unresolved rather than risk bridging it to the wrong
 * drug (which would silently create/miss an incorrect interaction record).
 */
async function resolveRxcuiByName(
  name: string
): Promise<RxnormResolution | null> {
  const exactUrl = `${RXNORM_BASE}/rxcui.json?name=${encodeURIComponent(name)}`;
  const exactRes = await fetchWithRetry(exactUrl);
  if (exactRes?.ok) {
    const data = await exactRes.json();
    const rxcui = data?.idGroup?.rxnormId?.[0];
    if (rxcui) return { rxcui, score: 100, matchedName: name };
  }

  const approxUrl = `${RXNORM_BASE}/approximateTerm.json?term=${encodeURIComponent(
    name
  )}&maxEntries=1&option=1`;
  const approxRes = await fetchWithRetry(approxUrl);
  if (!approxRes?.ok) return null;

  const data = await approxRes.json();
  const candidate = data?.approximateGroup?.candidate?.[0];
  if (!candidate?.rxcui) return null;

  const score = Number(candidate.score ?? 0);
  if (score < APPROX_MATCH_MIN_SCORE) return null;

  return {
    rxcui: candidate.rxcui,
    score,
    matchedName: candidate.name ?? name,
  };
}

/**
 * Resolves many unmatched names concurrently (bounded concurrency), using
 * a disk cache so repeat runs don't re-query RxNorm for names already
 * resolved (or already confirmed unresolved).
 */
async function resolveUnmatchedNames(
  names: string[],
  cache: Map<string, RxnormResolution>
): Promise<Map<string, RxnormResolution>> {
  const resolved = new Map<string, RxnormResolution>();
  const toResolve = names.filter((n) => {
    const cached = cache.get(n.toLowerCase());
    if (cached) {
      resolved.set(n.toLowerCase(), cached);
      return false;
    }
    return true;
  });

  console.log(
    `  ${names.length - toResolve.length} names already cached, ${
      toResolve.length
    } to resolve via RxNorm`
  );

  const CONCURRENCY = 8;
  let index = 0;
  let sinceLastSave = 0;

  async function worker() {
    while (index < toResolve.length) {
      const i = index++;
      const name = toResolve[i];
      const result = await resolveRxcuiByName(name);
      if (result) {
        resolved.set(name.toLowerCase(), result);
        cache.set(name.toLowerCase(), result);
      }
      sinceLastSave++;
      if (sinceLastSave >= 200) {
        saveCache(cache);
        sinceLastSave = 0;
      }
      if (i % 100 === 0)
        console.log(`  resolving unmatched names... ${i}/${toResolve.length}`);
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  saveCache(cache);
  return resolved;
}

async function seed() {
  ensureDirs();

  const { nameToId, rxcuiToId } = await loadDrugMaps();
  const rows = readAllCsvRows();
  console.log(`Total raw interaction rows: ${rows.length}`);

  // collect every unique raw name across the whole dataset once
  const allNames = new Set<string>();
  for (const row of rows) {
    if (row.Drug_A?.trim()) allNames.add(row.Drug_A.trim());
    if (row.Drug_B?.trim()) allNames.add(row.Drug_B.trim());
  }
  console.log(`Unique drug names across all files: ${allNames.size}`);

  // pass A: deterministic, no API calls -- strip route/form qualifiers
  // and match the base ingredient where possible
  const strippedMatches = applyRouteSuffixStripping(allNames, nameToId);
  writeFileSync(STRIPPED_LOG_FILE, JSON.stringify(strippedMatches, null, 2));
  console.log(
    `Route-suffix stripping matched ${strippedMatches.length} names to existing drugs (logged to ${STRIPPED_LOG_FILE})`
  );

  // pass B: whatever's still unmatched after stripping goes to RxNorm
  const unmatchedNames = new Set<string>();
  for (const name of allNames) {
    if (!nameToId.has(name.toLowerCase())) unmatchedNames.add(name);
  }
  console.log(
    `Unique unmatched names to resolve via RxNorm: ${unmatchedNames.size}`
  );

  const cache = loadCache();
  const resolvedRxcuis = await resolveUnmatchedNames(
    Array.from(unmatchedNames),
    cache
  );

  const bridgedMatches: BridgedMatch[] = [];
  const stillUnresolvedNames: string[] = [];

  for (const name of unmatchedNames) {
    const result = resolvedRxcuis.get(name.toLowerCase());
    if (!result) {
      stillUnresolvedNames.push(name);
      continue;
    }
    const drugId = rxcuiToId.get(result.rxcui);
    if (!drugId) {
      stillUnresolvedNames.push(name);
      continue;
    }
    nameToId.set(name.toLowerCase(), drugId);
    bridgedMatches.push({
      sourceName: name,
      rxcui: result.rxcui,
      score: result.score,
      matchedName: result.matchedName,
      resolvedDrugId: drugId,
    });
  }

  writeFileSync(BRIDGED_LOG_FILE, JSON.stringify(bridgedMatches, null, 2));
  writeFileSync(
    UNMATCHED_LOG_FILE,
    JSON.stringify(stillUnresolvedNames, null, 2)
  );

  console.log(
    `Bridged ${bridgedMatches.length} previously-unmatched names to existing drugs via RxNorm`
  );
  console.log(
    `  -> ${
      bridgedMatches.filter((m) => m.score < 100).length
    } of those were fuzzy matches (score >= ${APPROX_MATCH_MIN_SCORE})`
  );
  console.log(
    `${stillUnresolvedNames.length} names remain unresolved, logged to ${UNMATCHED_LOG_FILE}`
  );

  // pass 3: build interaction rows using the now-augmented name map.
  // Every pair is stored in a consistent sorted order (matching the dedup
  // key) so the same real-world pair can never be stored twice under two
  // different id orderings.
  const seenPairs = new Set<string>();
  const toInsert: any[] = [];
  let stillUnmatchedRowCount = 0;

  for (const row of rows) {
    const nameA = row.Drug_A?.trim();
    const nameB = row.Drug_B?.trim();
    if (!nameA || !nameB) continue;

    const idA = nameToId.get(nameA.toLowerCase());
    const idB = nameToId.get(nameB.toLowerCase());

    if (!idA || !idB) {
      stillUnmatchedRowCount++;
      continue;
    }

    const dedupKey = [idA, idB].sort().join("|");
    if (seenPairs.has(dedupKey)) continue;
    seenPairs.add(dedupKey);

    const [drugAId, drugBId] = [idA, idB].sort();

    toInsert.push({
      drug_a_id: drugAId,
      drug_b_id: drugBId,
      severity: normalizeSeverity(row.Level),
      drug_a_name_raw: nameA,
      drug_b_name_raw: nameB,
      source: "DDInter 1.0",
    });
  }

  console.log(`Matched, deduped interactions to insert: ${toInsert.length}`);
  console.log(
    `Still unmatched after all resolution passes (skipped rows): ${stillUnmatchedRowCount}`
  );

  const batches = chunk(toInsert, BATCH_SIZE);
  let inserted = 0;
  const failedBatches: { batchIndex: number; error: string; rows: any[] }[] =
    [];

  for (let i = 0; i < batches.length; i++) {
    const { error } = await supabase
      .from("interactions")
      .upsert(batches[i], {
        onConflict: "drug_a_id,drug_b_id",
        ignoreDuplicates: true,
      });

    if (error) {
      console.error(`Batch ${i + 1}/${batches.length} failed:`, error.message);
      failedBatches.push({
        batchIndex: i,
        error: error.message,
        rows: batches[i],
      });
      continue;
    }

    inserted += batches[i].length;
    console.log(
      `Batch ${i + 1}/${batches.length} done (${inserted}/${
        toInsert.length
      } total)`
    );
  }

  if (failedBatches.length > 0) {
    writeFileSync(FAILED_BATCHES_FILE, JSON.stringify(failedBatches, null, 2));
    console.error(
      `\n${failedBatches.length}/${batches.length} batches FAILED (${
        toInsert.length - inserted
      } rows not inserted). ` + `Details written to ${FAILED_BATCHES_FILE}`
    );
  }

  console.log("\n--- Seeding summary ---");
  console.log(`Inserted: ${inserted}/${toInsert.length} interaction rows`);
  console.log(
    `Route-suffix matches: ${strippedMatches.length} (see ${STRIPPED_LOG_FILE})`
  );
  console.log(
    `RxNorm bridges applied: ${bridgedMatches.length} (see ${BRIDGED_LOG_FILE})`
  );
  console.log(
    `Unresolved names: ${stillUnresolvedNames.length} (see ${UNMATCHED_LOG_FILE})`
  );
  console.log(
    `Skipped source rows (couldn't match a drug): ${stillUnmatchedRowCount}`
  );

  if (failedBatches.length > 0) {
    process.exitCode = 1;
  }
}

seed().catch((err) => {
  console.error("Seed script failed:", err);
  process.exit(1);
});
