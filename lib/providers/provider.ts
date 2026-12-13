import type { ProviderCapability } from "@/lib/contracts/studio";

export type ProviderHealth = {
  available: boolean | null;
  lastCheckedAt: string | null;
  error: string | null;
  checked: boolean;
};

export interface ProviderAdapter {
  id: string;
  capabilities(): ProviderCapability[];
  health(options?: { probe?: boolean; timeoutMs?: number }): Promise<ProviderHealth>;
}
