import { createClient } from "@supabase/supabase-js";

// Service role client — bypasses RLS. Never use this key client-side.
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const RXNORM_BASE = "https://rxnav.nlm.nih.gov/REST";
const BATCH_SIZE = 500;

interface RawConcept {
  rxcui: string;
  name: string;
}

async function fetchConceptsByTTY(tty: string): Promise<RawConcept[]> {
  const url = `${RXNORM_BASE}/allconcepts.json?tty=${tty}`;
  const res = await fetch(url);

  if (!res.ok) {
    throw new Error(`Failed to fetch tty=${tty}: ${res.status}`);
  }

  const data = await res.json();
  const concepts = data?.minConceptGroup?.minConcept ?? [];

  return concepts
    .filter((c: any) => c.rxcui && c.name)
    .map((c: any) => ({ rxcui: String(c.rxcui), name: c.name }));
}

function chunk<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

async function seed() {
  console.log("Fetching ingredient (IN) concepts...");
  const ingredients = await fetchConceptsByTTY("IN");
  console.log(`  -> ${ingredients.length} ingredients`);

  console.log("Fetching brand name (BN) concepts...");
  const brands = await fetchConceptsByTTY("BN");
  console.log(`  -> ${brands.length} brand names`);

  // dedupe by rxcui across both sets
  const seen = new Set<string>();
  const combined: RawConcept[] = [];

  for (const concept of [...ingredients, ...brands]) {
    if (seen.has(concept.rxcui)) continue;
    seen.add(concept.rxcui);
    combined.push(concept);
  }

  console.log(`Total unique concepts to insert: ${combined.length}`);

  const batches = chunk(combined, BATCH_SIZE);
  let inserted = 0;

  for (let i = 0; i < batches.length; i++) {
    const batch = batches[i].map((c) => ({
      rxcui: c.rxcui,
      name: c.name,
    }));

    const { error } = await supabase
      .from("drugs")
      .upsert(batch, { onConflict: "rxcui", ignoreDuplicates: true });

    if (error) {
      console.error(`Batch ${i + 1}/${batches.length} failed:`, error.message);
      continue;
    }

    inserted += batch.length;
    console.log(
      `Batch ${i + 1}/${batches.length} done (${inserted}/${
        combined.length
      } total)`
    );
  }

  console.log("Seeding complete.");
}

seed().catch((err) => {
  console.error("Seed script failed:", err);
  process.exit(1);
});
