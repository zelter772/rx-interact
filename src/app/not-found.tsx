import Link from "next/link";
import { SearchX } from "lucide-react";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center px-6 text-center">
      <SearchX className="h-10 w-10 text-ink/25" />
      <h1 className="mt-4 font-display text-2xl font-semibold text-ink">
        We couldn&apos;t find that
      </h1>
      <p className="mt-2 font-sans text-sm text-ink/50">
        The drug or page you&apos;re looking for doesn&apos;t exist, or the link
        may be outdated.
      </p>
      <Link
        href="/"
        className="mt-6 bg-brand px-4 py-2.5 font-sans text-sm font-medium text-white transition-colors hover:bg-brand-dark"
      >
        Back to search
      </Link>
    </main>
  );
}
