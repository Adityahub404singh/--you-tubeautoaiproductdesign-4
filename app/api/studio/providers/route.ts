import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getProviderHealth, listProviderCapabilities } from "@/lib/providers/registry";
import "@/lib/providers/defaults";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const capabilities = listProviderCapabilities();
  const health = await Promise.all(capabilities.map(async (capability) => ({ provider: capability.provider, health: await getProviderHealth(capability.provider) })));
  return NextResponse.json({ capabilities, health });
}
