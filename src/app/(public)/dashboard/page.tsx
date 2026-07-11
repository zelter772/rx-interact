import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AuthButton } from "@/components/AuthButton";
import { SavedDrugsList } from "@/components/drug/SavedDrugsList";

export default async function DashboardPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: savedItems, error } = await supabase
    .from("user_saved_items")
    .select("id, drug_id, created_at, drugs!drug_id(id, rxcui, name)")
    .eq("user_id", user.id)
    .eq("item_type", "drug")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Failed to load saved items:", error.message);
  }

  const items = savedItems ?? [];
  const memberSince = new Date(user.created_at).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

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
        Your saved drugs
      </h1>

      <div className="mt-4 flex gap-6">
        <div>
          <p className="font-display text-2xl font-semibold text-ink">
            {items.length}
          </p>
          <p className="font-sans text-xs text-ink/40">
            drug{items.length === 1 ? "" : "s"} saved
          </p>
        </div>
        <div>
          <p className="font-display text-2xl font-semibold text-ink">
            {memberSince}
          </p>
          <p className="font-sans text-xs text-ink/40">member since</p>
        </div>
      </div>

      <div className="mt-10">
        <SavedDrugsList
          initialItems={items
            .map((item) => {
              const drug = Array.isArray(item.drugs)
                ? item.drugs[0]
                : item.drugs;
              if (!drug) return null;
              return {
                id: item.id,
                drugId: drug.id,
                rxcui: drug.rxcui,
                name: drug.name,
              };
            })
            .filter((x): x is NonNullable<typeof x> => x !== null)}
        />
      </div>
    </main>
  );
}
