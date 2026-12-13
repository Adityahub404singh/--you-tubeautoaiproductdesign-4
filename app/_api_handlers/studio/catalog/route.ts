import { NextResponse } from "next/server";
import { getStudioCatalogForClient } from "@/lib/studio-catalog";
import { listProviderCapabilities } from "@/lib/providers/registry";
import "@/lib/providers/defaults";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ catalog: getStudioCatalogForClient(), providers: listProviderCapabilities() });
  } catch {
    return NextResponse.json({ error: "Studio catalog is unavailable." }, { status: 500 });
  }
}
