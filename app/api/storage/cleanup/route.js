import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "Storage cleanup is disabled to preserve user files." },
    { status: 503 },
  );
}
