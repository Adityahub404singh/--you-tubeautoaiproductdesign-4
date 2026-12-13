const cache = new Map();
const CACHE_MS = 30 * 60 * 1000;
const timeoutFetch = async (url, options = {}, timeoutMs = 8000) => fetch(url, { ...options, signal: AbortSignal.timeout(timeoutMs), headers: { "user-agent": "StudioZenith/1.0 (public trend discovery)", ...options.headers } });
const freshness = (time) => Date.now() - new Date(time).getTime() < 60 * 60 * 1000 ? "fresh" : "older-than-1h";

function xmlItems(text) {
  return [...text.matchAll(/<item>([\s\S]*?)<\/item>/gi)].map((match) => {
    const read = (tag) => (match[1].match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"))?.[1] || "").replace(/<!\[CDATA\[|\]\]>/g, "").trim();
    return { title: read("title"), url: read("link") };
  }).filter((item) => item.title && item.url);
}

export async function fetchTrends({ region = "US", fetcher = timeoutFetch, youtubeApiKey = process.env.YOUTUBE_DATA_API_KEY, now = new Date() } = {}) {
  const cacheKey = region.toUpperCase();
  const saved = cache.get(cacheKey);
  if (saved && Date.now() - saved.cachedAt < CACHE_MS) return { ...saved.data, cached: true };
  const fetchedAt = now.toISOString();
  const sources = [];
  const trends = [];
  const safeCall = async (name, work) => {
    try { const items = await work(); sources.push({ source: name, available: true, lastUpdated: fetchedAt }); trends.push(...items); }
    catch { sources.push({ source: name, available: false, lastUpdated: fetchedAt, error: "source_unavailable" }); }
  };

  await Promise.all([
    safeCall("hacker-news", async () => {
      const idsResponse = await fetcher("https://hacker-news.firebaseio.com/v0/topstories.json");
      if (!idsResponse.ok) throw new Error("unavailable");
      const ids = (await idsResponse.json()).slice(0, 12);
      return Promise.all(ids.slice(0, 8).map(async (id) => {
        const response = await fetcher(`https://hacker-news.firebaseio.com/v0/item/${id}.json`);
        if (!response.ok) throw new Error("unavailable");
        const item = await response.json();
        return { title: item.title, source: "hacker-news", url: item.url || `https://news.ycombinator.com/item?id=${id}`, fetchedAt, freshness: freshness(fetchedAt), region, measured: { rank: ids.indexOf(id) + 1, views: null, rawMetric: { score: item.score, comments: item.descendants } }, aiSuggestion: null };
      }));
    }),
    safeCall("google-trends-rss", async () => {
      const response = await fetcher(`https://trends.google.com/trending/rss?geo=${encodeURIComponent(region)}`);
      if (!response.ok) throw new Error("unavailable");
      return xmlItems(await response.text()).map((item, index) => ({ title: item.title, source: "google-trends-rss", url: item.url, fetchedAt, freshness: freshness(fetchedAt), region, measured: { rank: index + 1, views: null, rawMetric: null }, aiSuggestion: null }));
    }),
    safeCall("wikipedia-pageviews", async () => {
      const day = new Date(now.getTime() - 86400000).toISOString().slice(0, 10).replace(/-/g, "/");
      const response = await fetcher(`https://wikimedia.org/api/rest_v1/metrics/pageviews/top/en.wikipedia/all-access/${day}`);
      if (!response.ok) throw new Error("unavailable");
      const data = await response.json();
      return (data.items?.[0]?.articles || []).slice(0, 10).map((item, index) => ({ title: item.article.replace(/_/g, " "), source: "wikipedia-pageviews", url: `https://en.wikipedia.org/wiki/${encodeURIComponent(item.article)}`, fetchedAt, freshness: freshness(fetchedAt), region, measured: { rank: index + 1, views: item.views, rawMetric: { pageviews: item.views } }, aiSuggestion: null }));
    }),
    safeCall("reddit-public-rss", async () => {
      const response = await fetcher("https://www.reddit.com/r/technology+science+education/hot.rss?limit=10", { headers: { accept: "application/rss+xml" } });
      if (!response.ok) throw new Error("unavailable");
      return xmlItems(await response.text()).map((item) => ({ title: item.title, source: "reddit-public-rss", url: item.url, fetchedAt, freshness: freshness(fetchedAt), region, measured: null, aiSuggestion: null }));
    }),
    safeCall("youtube-most-popular", async () => {
      if (!youtubeApiKey) throw new Error("not_configured");
      const response = await fetcher(`https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&chart=mostPopular&regionCode=${encodeURIComponent(region)}&maxResults=10&key=${encodeURIComponent(youtubeApiKey)}`);
      if (!response.ok) throw new Error("unavailable");
      const data = await response.json();
      return (data.items || []).map((item, index) => ({ title: item.snippet.title, source: "youtube-most-popular", url: `https://www.youtube.com/watch?v=${item.id}`, fetchedAt, freshness: freshness(fetchedAt), region, measured: { rank: index + 1, views: Number(item.statistics?.viewCount || 0), rawMetric: { viewCount: Number(item.statistics?.viewCount || 0) } }, aiSuggestion: null }));
    }),
  ]);

  const data = trends.length ? { trends, sources, fetchedAt, region, fallback: false } : { trends: [{ title: "No live trend sources are available right now.", source: "offline-sample", url: null, fetchedAt, freshness: "offline", region, measured: null, aiSuggestion: null }], sources, fetchedAt, region, fallback: true };
  cache.set(cacheKey, { cachedAt: Date.now(), data });
  return { ...data, cached: false };
}

export function clearTrendCache() { cache.clear(); }
