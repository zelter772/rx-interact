"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const supabase = createClient();
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);

    if (mode === "signin") {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      setLoading(false);
      if (error) {
        setError(error.message);
        return;
      }
      router.push("/");
      router.refresh();
    } else {
      const { error } = await supabase.auth.signUp({ email, password });
      setLoading(false);
      if (error) {
        setError(error.message);
        return;
      }
      setMessage("Check your email to confirm your account, then sign in.");
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-6">
      <h1 className="font-display text-2xl font-semibold text-ink">
        {mode === "signin" ? "Sign in" : "Create an account"}
      </h1>
      <p className="mt-2 font-sans text-sm text-ink/50">
        Save drugs and interaction checks to come back to later.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-3">
        <input
          type="email"
          required
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="border-2 border-ink/15 bg-surface px-3 py-2.5 font-sans text-sm text-ink placeholder:text-ink/35 focus:border-brand focus:outline-none"
        />
        <input
          type="password"
          required
          minLength={6}
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="border-2 border-ink/15 bg-surface px-3 py-2.5 font-sans text-sm text-ink placeholder:text-ink/35 focus:border-brand focus:outline-none"
        />

        {error && (
          <p className="font-sans text-xs text-severity-major">{error}</p>
        )}
        {message && (
          <p className="font-sans text-xs text-severity-minor">{message}</p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="mt-2 bg-brand py-2.5 font-sans text-sm font-medium text-white transition-colors hover:bg-brand-dark disabled:opacity-50"
        >
          {loading
            ? "Please wait..."
            : mode === "signin"
            ? "Sign in"
            : "Create account"}
        </button>
      </form>

      <button
        type="button"
        onClick={() => {
          setMode(mode === "signin" ? "signup" : "signin");
          setError(null);
          setMessage(null);
        }}
        className="mt-4 font-sans text-xs text-brand hover:underline"
      >
        {mode === "signin"
          ? "Don't have an account? Sign up"
          : "Already have an account? Sign in"}
      </button>

      <Link
        href="/"
        className="mt-6 font-sans text-xs text-ink/40 hover:text-ink/60"
      >
        ← Back to search
      </Link>
    </main>
  );
}
