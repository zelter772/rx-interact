"use client";

import { useEffect, useState } from "react";
import { Bookmark } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface SaveButtonProps {
  drugId: string;
  onSavedChange?: (saved: boolean) => void;
}

export function SaveButton({ drugId, onSavedChange }: SaveButtonProps) {
  const supabase = createClient();
  const [userId, setUserId] = useState<string | null>(null);
  const [savedRowId, setSavedRowId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = createClient();
    let mounted = true;
    supabase.auth.getUser().then(async ({ data }) => {
      if (!mounted) return;
      const uid = data.user?.id ?? null;
      setUserId(uid);
      if (uid) {
        const { data: row } = await supabase
          .from("user_saved_items")
          .select("id")
          .eq("user_id", uid)
          .eq("item_type", "drug")
          .eq("drug_id", drugId)
          .maybeSingle();
        if (mounted) setSavedRowId(row?.id ?? null);
      }
      if (mounted) setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, [drugId]);

  async function toggleSave() {
    if (!userId) return;
    if (savedRowId) {
      await supabase.from("user_saved_items").delete().eq("id", savedRowId);
      setSavedRowId(null);
      onSavedChange?.(false);
    } else {
      const { data } = await supabase
        .from("user_saved_items")
        .insert({
          user_id: userId,
          item_type: "drug",
          drug_id: drugId,
          is_favorite: true,
        })
        .select("id")
        .single();
      setSavedRowId(data?.id ?? null);
      onSavedChange?.(true);
    }
  }

  if (loading) {
    return (
      <button
        type="button"
        disabled
        className="flex shrink-0 items-center gap-1.5 border-2 border-ink/10 px-3 py-2 font-sans text-xs text-ink/30"
      >
        <Bookmark className="h-3.5 w-3.5" />
        Save
      </button>
    );
  }

  if (!userId) {
    return (
      <a
        href="/login"
        title="Sign in to save drugs to your list"
        className="flex shrink-0 items-center gap-1.5 border-2 border-ink/10 px-3 py-2 font-sans text-xs text-ink/40 transition-colors hover:border-brand hover:text-brand"
      >
        <Bookmark className="h-3.5 w-3.5" />
        Save
      </a>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleSave}
      className={`flex shrink-0 items-center gap-1.5 border-2 px-3 py-2 font-sans text-xs transition-colors ${
        savedRowId
          ? "border-brand bg-brand-light text-brand-dark"
          : "border-ink/15 text-ink/60 hover:border-brand hover:text-brand"
      }`}
    >
      <Bookmark
        className="h-3.5 w-3.5"
        fill={savedRowId ? "currentColor" : "none"}
      />
      {savedRowId ? "Saved" : "Save"}
    </button>
  );
}
