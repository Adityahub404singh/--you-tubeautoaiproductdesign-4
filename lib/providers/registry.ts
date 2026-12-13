import type { ProviderAdapter, ProviderHealth } from "@/lib/providers/provider";

const adapters = new Map<string, ProviderAdapter>();

export function registerProvider(adapter: ProviderAdapter): void {
  adapters.set(adapter.id, adapter);
}

export function getProvider(id: string): ProviderAdapter | undefined {
  return adapters.get(id);
}

export function listProviderCapabilities() {
  return [...adapters.values()].flatMap((adapter) => adapter.capabilities());
}

export async function getProviderHealth(id: string, options?: { probe?: boolean; timeoutMs?: number }): Promise<ProviderHealth> {
  const adapter = adapters.get(id);
  if (!adapter) return { available: null, lastCheckedAt: null, error: "unknown_provider", checked: false };
  try {
    return await adapter.health({ probe: false, timeoutMs: options?.timeoutMs ?? 3000 });
  } catch {
    return { available: null, lastCheckedAt: new Date().toISOString(), error: "health_check_failed", checked: true };
  }
}

export function clearProviderRegistryForTests(): void {
  adapters.clear();
}
