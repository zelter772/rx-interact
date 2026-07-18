"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Bookmark, History } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";

export function AuthButton() {
  const supabase = createClient();
  const router = useRouter();
  const [email, setEmail] = useState<string | null | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth
      .getUser()
      .then(({ data }) => setEmail(data.user?.email ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setEmail(session?.user?.email ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  async function signOut() {
    await supabase.auth.signOut();
    setOpen(false);
    router.push("/");
    router.refresh();
  }

  if (email === undefined) return <div className="h-9 w-9" />;

  if (!email) {
    return (
      <a
        href="/login"
        className="flex h-9 items-center border-2 border-ink/15 px-3 font-sans text-xs text-ink/60 transition-colors hover:border-brand hover:text-brand"
      >
        Sign in
      </a>
    );
  }

  const initial = email.charAt(0).toUpperCase();

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="true"
        className={`flex h-9 w-9 items-center justify-center rounded-full border-2 font-sans text-sm font-semibold transition-colors ${
          open
            ? "border-brand text-brand"
            : "border-ink/15 text-ink/70 hover:border-brand hover:text-brand"
        }`}
      >
        {initial}
      </button>

      <div
        className={`absolute right-0 top-full z-50 mt-2 w-60 origin-top-right border-2 border-ink/15 bg-surface p-1 shadow-lg transition-all duration-150 ease-out ${
          open
            ? "translate-y-0 scale-100 opacity-100"
            : "pointer-events-none -translate-y-1 scale-95 opacity-0"
        }`}
      >
        <div className="border-b border-ink/10 px-3 py-2.5">
          <p className="font-mono text-xs text-ink/50 break-all">{email}</p>
        </div>
        <Link
          href="/dashboard"
          onClick={() => setOpen(false)}
          className="mt-1 flex w-full items-center gap-2 px-3 py-2 font-sans text-sm text-ink/70 transition-colors hover:bg-brand-light hover:text-brand"
        >
          <Bookmark className="h-4 w-4" />
          Saved drugs
        </Link>
        <Link
          href="/history"
          onClick={() => setOpen(false)}
          className="flex w-full items-center gap-2 px-3 py-2 font-sans text-sm text-ink/70 transition-colors hover:bg-brand-light hover:text-brand"
        >
          <History className="h-4 w-4" />
          Search history
        </Link>
        <button
          onClick={signOut}
          className="flex w-full items-center gap-2 px-3 py-2 font-sans text-sm text-ink/70 transition-colors hover:bg-severity-major/5 hover:text-severity-major"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </div>
    </div>
  );
}
