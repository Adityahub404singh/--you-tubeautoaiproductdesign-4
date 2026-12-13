import { NextResponse } from "next/server";

// Legacy queue items do not record an owning user and may contain previously
// supplied upload tokens. Keep the files intact, but do not expose or process
// them until they can be safely migrated to user-owned records.
function unavailable() {
  return NextResponse.json(
    { error: "The legacy upload queue is disabled pending a user ownership migration." },
    { status: 503 },
  );
}

export async function GET() {
  return unavailable();
}

export async function POST() {
  return unavailable();
}
