"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  ExternalLink,
  Instagram,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Unplug,
  Youtube,
} from "lucide-react";

type PlatformStatus = {
  connected: boolean;
  accountName?: string;
  handle?: string;
  avatarUrl?: string;
  needsReconnect?: boolean;
  error?: string;
};

function StatusBadge({ status }: { status: PlatformStatus }) {
  if (status.needsReconnect) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
        Reconnect needed
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
        status.connected
          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
          : "border-zinc-700 bg-zinc-800 text-zinc-400"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          status.connected ? "bg-emerald-400" : "bg-zinc-500"
        }`}
      />
      {status.connected ? "Connected" : "Not connected"}
    </span>
  );
}

export default function ChannelsPage() {
  const [youtube, setYoutube] = useState<PlatformStatus>({ connected: false });
  const [instagram, setInstagram] = useState<PlatformStatus>({ connected: false });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pageError, setPageError] = useState("");
  const [bannerMessage, setBannerMessage] = useState("");
  const [connecting, setConnecting] = useState<"youtube" | "instagram" | null>(null);
  const [disconnecting, setDisconnecting] = useState<"youtube" | "instagram" | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const connectedParam = params.get("connected");
    const errorParam = params.get("error") || params.get("message");

    if (connectedParam) {
      const label = connectedParam.toLowerCase() === "youtube" ? "YouTube" : "Instagram";
      setBannerMessage(`${label} account successfully connected and verified.`);
    }
    if (errorParam) {
      setPageError(decodeURIComponent(errorParam));
    }
    if (connectedParam || errorParam) {
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  const checkConnections = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    setPageError("");

    const [ytResult, igResult] = await Promise.allSettled([
      fetch("/api/youtube/status", { cache: "no-store" }),
      fetch("/api/instagram/status", { cache: "no-store" }),
    ]);

    const errors: string[] = [];

    if (ytResult.status === "fulfilled") {
      const ytData = await ytResult.value.json().catch(() => ({}));
      if (ytResult.value.ok) {
        setYoutube({
          connected: ytData.connected === true,
          accountName: ytData.channelTitle || ytData.title || ytData.name || undefined,
          handle: ytData.customUrl || ytData.handle || undefined,
          avatarUrl: ytData.thumbnail || ytData.avatarUrl || undefined,
          needsReconnect: Boolean(ytData.needsReconnect || ytData.expired),
        });
      } else {
        errors.push(ytData.error || `YouTube status check failed (${ytResult.value.status})`);
      }
    } else {
      errors.push("YouTube status endpoint unreachable.");
    }

    if (igResult.status === "fulfilled") {
      const igData = await igResult.value.json().catch(() => ({}));
      if (igResult.value.ok) {
        setInstagram({
          connected: igData.connected === true,
          accountName: igData.username || igData.name || undefined,
          handle: igData.username ? `@${String(igData.username).replace(/^@/, "")}` : undefined,
          avatarUrl: igData.profilePictureUrl || igData.avatarUrl || undefined,
          needsReconnect: Boolean(igData.needsReconnect || igData.expired),
        });
      } else {
        errors.push(igData.error || `Instagram status check failed (${igResult.value.status})`);
      }
    } else {
      errors.push("Instagram status endpoint unreachable.");
    }

    if (errors.length > 0) {
      setPageError(errors.join(" • "));
    }

    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    void checkConnections();
  }, [checkConnections]);

  const connectPlatform = (platform: "youtube" | "instagram") => {
    setConnecting(platform);
    setPageError("");
    setBannerMessage("");

    const url =
      platform === "youtube"
        ? "/api/auth/youtube?action=connect"
        : "/api/auth/instagram?action=connect";

    window.location.assign(url);
  };

  const disconnectPlatform = async (platform: "youtube" | "instagram") => {
    const label = platform === "youtube" ? "YouTube" : "Instagram";
    if (!window.confirm(`Disconnect ${label} from your publishing workflow?`)) return;

    setDisconnecting(platform);
    setPageError("");
    setBannerMessage("");

    try {
      const res = await fetch(`/api/${platform}/disconnect`, { method: "POST" });
      if (!res.ok) {
        window.location.assign(`/api/auth/${platform}?action=disconnect`);
        return;
      }
      if (platform === "youtube") setYoutube({ connected: false });
      else setInstagram({ connected: false });
      setBannerMessage(`${label} disconnected.`);
    } catch {
      window.location.assign(`/api/auth/${platform}?action=disconnect`);
    } finally {
      setDisconnecting(null);
    }
  };

  const connectedCount = Number(youtube.connected) + Number(instagram.connected);

  const platforms = [
    {
      id: "youtube" as const,
      name: "YouTube",
      description: "Connect your channel to auto-upload Shorts, check duplicates, and schedule releases.",
      permissions: "YouTube Data API v3 · Upload & Channel Read",
      status: youtube,
      icon: Youtube,
      iconStyle: "bg-red-600/15 text-red-500 ring-1 ring-red-500/20",
      buttonStyle: "bg-red-600 hover:bg-red-500",
    },
    {
      id: "instagram" as const,
      name: "Instagram",
      description: "Connect your Instagram Business or Creator account for Reels publishing.",
      permissions: "Instagram Graph API · Reels Publishing",
      status: instagram,
      icon: Instagram,
      iconStyle: "bg-gradient-to-br from-purple-600/20 via-pink-500/20 to-orange-400/20 text-pink-400 ring-1 ring-pink-500/20",
      buttonStyle: "bg-gradient-to-r from-purple-600 to-pink-500 hover:opacity-90",
    },
  ];

  return (
    <main className="min-h-screen bg-zinc-950 px-4 py-8 text-white sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-sm text-zinc-400 transition hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Link>

          {youtube.connected && (
            <Link
              href="/dashboard/hypit"
              className="inline-flex items-center gap-2 rounded-lg bg-purple-600/20 px-3.5 py-2 text-xs font-semibold text-purple-300 ring-1 ring-purple-500/30 transition hover:bg-purple-600/30"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Open Auto-Clip Studio
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-800/80 pb-6">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-purple-400">
              Account Integrations
            </p>
            <h1 className="text-3xl font-bold tracking-tight">
              Connected Platforms
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-zinc-400">
              Link your publishing channels once so your AI video pipeline can verify duplicates and push Shorts or Reels automatically.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void checkConnections(true)}
            disabled={loading || refreshing}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900/60 px-4 py-2.5 text-sm font-medium transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${loading || refreshing ? "animate-spin" : ""}`}
            />
            {refreshing ? "Refreshing..." : "Refresh Status"}
          </button>
        </header>

        {bannerMessage && (
          <div
            role="status"
            className="flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200"
          >
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
            <p className="font-medium">{bannerMessage}</p>
          </div>
        )}

        {pageError && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">Connection notice</p>
              <p className="mt-1 break-words text-amber-100/85">{pageError}</p>
              <p className="mt-1.5 text-xs text-amber-100/70">
                Refresh status karein ya platform ko dubara reconnect karein.
              </p>
            </div>
          </div>
        )}

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Your accounts</h2>
            {!loading && (
              <span className="rounded-full border border-zinc-800 bg-zinc-900 px-3 py-1 text-xs font-medium text-zinc-400">
                {connectedCount} of {platforms.length} connected
              </span>
            )}
          </div>

          {loading ? (
            <div className="flex min-h-48 items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-900/50">
              <div className="flex items-center gap-3 text-sm text-zinc-400">
                <Loader2 className="h-5 w-5 animate-spin text-purple-400" />
                Checking platform connections...
              </div>
            </div>
          ) : (
            <div className="grid gap-4">
              {platforms.map((platform) => {
                const Icon = platform.icon;
                const isConnecting = connecting === platform.id;
                const isDisconnecting = disconnecting === platform.id;

                return (
                  <article
                    key={platform.id}
                    className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 transition hover:border-zinc-700 sm:p-6"
                  >
                    <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-start gap-4">
                        <div
                          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${platform.iconStyle}`}
                        >
                          <Icon className="h-7 w-7" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-3">
                            <h3 className="text-lg font-semibold">
                              {platform.name}
                            </h3>
                            <StatusBadge status={platform.status} />
                          </div>

                          {platform.status.connected && (platform.status.accountName || platform.status.handle) && (
                            <p className="mt-1.5 text-sm font-medium text-zinc-200">
                              {platform.status.accountName}
                              {platform.status.handle ? (
                                <span className="ml-2 text-xs text-zinc-400">
                                  ({platform.status.handle})
                                </span>
                              ) : null}
                            </p>
                          )}

                          <p className="mt-1.5 text-sm leading-6 text-zinc-400">
                            {platform.description}
                          </p>

                          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500">
                            <span className="inline-flex items-center gap-1.5">
                              {platform.status.connected ? (
                                <>
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                                  OAuth token active
                                </>
                              ) : (
                                "Ready to connect via official OAuth"
                              )}
                            </span>
                            <span className="inline-flex items-center gap-1 text-zinc-600">
                              <ShieldCheck className="h-3.5 w-3.5" />
                              {platform.permissions}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2.5 sm:pl-4">
                        {platform.status.connected ? (
                          <>
                            <button
                              type="button"
                              onClick={() => connectPlatform(platform.id)}
                              disabled={connecting !== null || disconnecting !== null}
                              className="inline-flex items-center justify-center gap-2 rounded-lg border border-zinc-700 bg-zinc-800/80 px-3.5 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {isConnecting ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <RefreshCw className="h-3.5 w-3.5" />
                              )}
                              Reconnect
                            </button>

                            <button
                              type="button"
                              onClick={() => void disconnectPlatform(platform.id)}
                              disabled={connecting !== null || disconnecting !== null}
                              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-500/20 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-300 transition hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {isDisconnecting ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Unplug className="h-3.5 w-3.5" />
                              )}
                              Disconnect
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => connectPlatform(platform.id)}
                            disabled={connecting !== null}
                            className={`inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto ${platform.buttonStyle}`}
                          >
                            {isConnecting ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <ExternalLink className="h-4 w-4" />
                            )}
                            {isConnecting
                              ? "Redirecting..."
                              : `Connect ${platform.name}`}
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <p className="text-xs leading-5 text-zinc-500">
          Note: Connecting an account grants publishing permissions through official OAuth tokens. You can refresh permissions or disconnect any platform at any time.
        </p>
      </div>
    </main>
  );
}
