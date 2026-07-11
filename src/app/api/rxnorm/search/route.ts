import { NextRequest, NextResponse } from "next/server";
import { searchDrugsByName } from "@/lib/rxnorm";

export async function GET(request: NextRequest) {
  const term = request.nextUrl.searchParams.get("q");

  if (!term || term.trim().length < 2) {
    return NextResponse.json(
      { error: "Query must be at least 2 characters" },
      { status: 400 }
    );
  }

  try {
    const results = await searchDrugsByName(term.trim());
    return NextResponse.json({ results });
  } catch (err) {
    console.error("RxNorm search error:", err);
    return NextResponse.json(
      { error: "Failed to search drugs" },
      { status: 502 }
    );
  }
}
