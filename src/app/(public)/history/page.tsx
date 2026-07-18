import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AuthButton } from "@/components/AuthButton";
import { SearchHistoryList } from "@/components/drug/SearchHistoryList";

export default async function HistoryPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: historyRows, error } = await supabase
    .from("search_history")
    .select("id, viewed_at, drugs(id, rxcui, name)")
    .eq("user_id", user.id)
    .order("viewed_at", { ascending: false })
    .limit(200);

  if (error) {
    console.error("Failed to load search history:", error.message);
  }

  const items = (historyRows ?? [])
    .map((row) => {
      const drug = Array.isArray(row.drugs) ? row.drugs[0] : row.drugs;
      if (!drug) return null;
      return {
        id: row.id,
        rxcui: drug.rxcui,
        name: drug.name,
        viewedAt: row.viewed_at,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  return (
    <main className="relative mx-auto min-h-screen max-w-2xl px-6 pb-20 pt-10">
      <div className="absolute flex gap-2 right-6 top-6">
        <AuthButton />
        <ThemeToggle />
      </div>

      <Link
        href="/"
        className="inline-flex items-center gap-1.5 font-sans text-sm text-ink/50 transition-colors hover:text-brand"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to search
      </Link>

      <h1 className="mt-8 font-display text-3xl font-semibold text-ink sm:text-4xl">
        Search history
      </h1>
      <p className="mt-2 font-sans text-sm text-ink/50">
        Drugs you&apos;ve looked up, most recent first.
      </p>

      <div className="mt-8">
        <SearchHistoryList initialItems={items} />
      </div>
    </main>
  );
}
