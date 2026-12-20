export const PLATFORMS = [
  "facebook",
  "google",
  "youtube",
  "reddit",
  "slickdeals",
  "deals",
  "dealnews",
  "bradsdeals",
  "bensbargains",
  "dealigg",
  "fatwallet",
  "woot",
  "reddit-deals",
  "reddit-buildapcsales",
  "reddit-frugal",
  "retailmenot",
  "coupons-com",
  "honey",
  "rakuten",
  "ibotta",
  "capital-one-shopping",
  "couponfollow",
  "dealspotr",
  "hip2save",
  "krazy-coupon-lady",
  "9to5toys",
  "techbargains",
  "verge",
  "cnet",
  "wirecutter",
  "groupon",
  "camelcamelcamel",
  "keepa",
] as const;

export type PlatformId = (typeof PLATFORMS)[number];

export type ResearchInput = {
  brand: string;
  asin?: string;
  sku?: string;
  promoCode?: string;
};

export type PromoTrace = {
  title: string;
  url: string;
  date: string | null;
  snippet: string;
  codes: string[];
  source: string;
};

export type PlatformStatus = "found" | "none" | "unavailable";

export type PlatformGroup = "core" | "community" | "coupon" | "editorial" | "price";

export type PlatformResult = {
  platform: PlatformId;
  label: string;
  group: PlatformGroup;
  kind: "promo" | "price-history";
  status: PlatformStatus;
  query: string;
  traces: PromoTrace[];
  codes: string[];
  note: string;
};

export type ResearchReport = {
  brand: string;
  asin: string | null;
  sku: string | null;
  promoCode: string | null;
  searchedAt: string;
  platforms: PlatformResult[];
};

export const PLATFORM_LABEL: Record<PlatformId, string> = {
  facebook: "Facebook",
  google: "Google",
  youtube: "YouTube",
  reddit: "Reddit",
  slickdeals: "Slickdeals",
  deals: "其他优惠站",
  dealnews: "DealNews",
  bradsdeals: "Brad's Deals",
  bensbargains: "Ben's Bargains",
  dealigg: "Dealigg",
  fatwallet: "FatWallet",
  woot: "Woot",
  "reddit-deals": "Reddit r/deals",
  "reddit-buildapcsales": "Reddit r/buildapcsales",
  "reddit-frugal": "Reddit r/frugal",
  retailmenot: "RetailMeNot",
  "coupons-com": "Coupons.com",
  honey: "Honey",
  rakuten: "Rakuten",
  ibotta: "Ibotta",
  "capital-one-shopping": "Capital One Shopping",
  couponfollow: "CouponFollow",
  dealspotr: "Dealspotr",
  hip2save: "Hip2Save",
  "krazy-coupon-lady": "Krazy Coupon Lady",
  "9to5toys": "9to5Toys",
  techbargains: "TechBargains",
  verge: "The Verge",
  cnet: "CNET",
  wirecutter: "Wirecutter",
  groupon: "Groupon",
  camelcamelcamel: "CamelCamelCamel（Amazon 价格历史）",
  keepa: "Keepa（Amazon 价格历史）",
};

export const ALLOWED_HOSTS = new Set([
  "news.google.com",
  "www.youtube.com",
  "youtube.com",
  "slickdeals.net",
  "www.slickdeals.net",
  "www.reddit.com",
  "old.reddit.com",
  "www.bing.com",
  "couponfollow.com",
  "www.couponfollow.com",
  "www.dealnews.com",
  "dealnews.com",
  "www.bradsdeals.com",
  "bradsdeals.com",
  "bensbargains.com",
  "www.bensbargains.com",
  "www.dealigg.com",
  "dealigg.com",
  "www.fatwallet.com",
  "fatwallet.com",
  "www.woot.com",
  "woot.com",
  "www.retailmenot.com",
  "retailmenot.com",
  "www.coupons.com",
  "coupons.com",
  "www.joinhoney.com",
  "joinhoney.com",
  "www.rakuten.com",
  "rakuten.com",
  "www.ibotta.com",
  "ibotta.com",
  "home.ibotta.com",
  "capitaloneshopping.com",
  "www.capitaloneshopping.com",
  "dealspotr.com",
  "www.dealspotr.com",
  "hip2save.com",
  "www.hip2save.com",
  "thekrazycouponlady.com",
  "www.thekrazycouponlady.com",
  "9to5toys.com",
  "www.9to5toys.com",
  "www.techbargains.com",
  "techbargains.com",
  "www.theverge.com",
  "theverge.com",
  "www.cnet.com",
  "cnet.com",
  "www.nytimes.com",
  "nytimes.com",
  "www.groupon.com",
  "groupon.com",
  "camelcamelcamel.com",
  "www.camelcamelcamel.com",
  "keepa.com",
  "www.keepa.com",
]);

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";

const CODE_STOP = new Set([
  "CODE",
  "CODES",
  "PROMO",
  "COUPON",
  "WITH",
  "FROM",
  "THIS",
  "THAT",
  "DEAL",
  "DEALS",
  "SALE",
  "FREE",
  "HTTP",
  "HTTPS",
  "HTML",
  "TRUE",
  "FALSE",
  "NULL",
  "ANKER",
]);

export type FetchResult = {
  ok: boolean;
  status: number;
  text: string;
  url: string;
};

export function normalizeInput(raw: ResearchInput): ResearchInput {
  const brand = cleanText(raw.brand, 80);
  if (!brand) {
    throw new Error("请填写品牌名称。");
  }
  return {
    brand,
    asin: optionalText(raw.asin, 40),
    sku: optionalText(raw.sku, 40),
    promoCode: optionalText(raw.promoCode, 40),
  };
}

export async function researchBrand(raw: ResearchInput): Promise<ResearchReport> {
  const input = normalizeInput(raw);
  const platforms = await Promise.all(
    PLATFORMS.map((platform) => searchPlatform(platform, input)),
  );
  return {
    brand: input.brand,
    asin: input.asin ?? null,
    sku: input.sku ?? null,
    promoCode: input.promoCode ?? null,
    searchedAt: new Date().toISOString(),
    platforms,
  };
}

export async function searchPlatform(
  platform: PlatformId,
  raw: ResearchInput,
): Promise<PlatformResult> {
  const input = normalizeInput(raw);
  switch (platform) {
    case "facebook":
      return searchFacebook(input);
    case "google":
      return searchGoogle(input);
    case "youtube":
      return searchYouTube(input);
    case "reddit":
      return searchReddit(input);
    case "slickdeals":
      return searchSlickdeals(input);
    case "deals":
      return searchDeals(input);
    default: {
      const { searchAddedSite } = await import("./sites");
      return searchAddedSite(platform, input);
    }
  }
}

function cleanText(value: string | undefined, max: number): string {
  return (value ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function optionalText(value: string | undefined, max: number): string | undefined {
  const cleaned = cleanText(value, max);
  return cleaned ? cleaned : undefined;
}

export function queryParts(input: ResearchInput, extra?: string): string {
  return [input.brand, input.asin, input.sku, input.promoCode, extra]
    .filter((part): part is string => Boolean(part))
    .join(" ");
}

export function mentions(haystack: string, needle: string): boolean {
  const compactHay = haystack.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, "");
  const compactNeedle = needle.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, "");
  if (!compactNeedle) return false;
  return compactHay.includes(compactNeedle);
}

function hasPromoSignal(text: string): boolean {
  return /promo|coupon|discount|\bcodes?\b|deal|sale|\d+\s*%|\boff\b|save\s*\$|优惠|折扣|满减/i.test(
    text,
  );
}

function matchesQuery(text: string, input: ResearchInput): boolean {
  if (!mentions(text, input.brand)) return false;
  const extras = [input.asin, input.sku, input.promoCode].filter(
    (part): part is string => Boolean(part),
  );
  if (extras.length === 0) return true;
  return extras.some((part) => mentions(text, part)) || mentions(text, input.brand);
}

export function extractCodes(text: string): string[] {
  const found = new Set<string>();
  const patterns = [
    /(?:promo\s*code|coupon\s*code|discount\s*code|优惠码|折扣码)\s*[:#]?\s*([A-Za-z0-9][A-Za-z0-9_-]{3,23})/gi,
    /\b(?:with|use)\s+code\s+([A-Za-z0-9][A-Za-z0-9_-]{3,23})/gi,
    /\bcode\s+([A-Z0-9][A-Z0-9_-]{3,23})\b/g,
  ];
  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) {
      const rawCode = match[1] ?? "";
      const code = rawCode.toUpperCase();
      const looksLikeCode = /\d/.test(rawCode) || rawCode === rawCode.toUpperCase();
      if (!code || !looksLikeCode || CODE_STOP.has(code) || /^\d+$/.test(code)) continue;
      found.add(code);
    }
  }
  return [...found].slice(0, 8);
}

export function clip(text: string, max = 240): string {
  const cleaned = decodeEntities(text).replace(/\s+/g, " ").trim();
  return cleaned.length > max ? `${cleaned.slice(0, max - 1)}…` : cleaned;
}

export function decodeEntities(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) =>
      String.fromCharCode(Number.parseInt(n, 16)),
    );
}

function isoDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return clip(value, 40);
  return parsed.toISOString().slice(0, 10);
}

export function safeHttpUrl(value: string): string | null {
  try {
    const url = new URL(value, "https://slickdeals.net");
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

export async function fetchPublic(url: string, accept: string): Promise<FetchResult> {
  const parsed = new URL(url);
  if (!ALLOWED_HOSTS.has(parsed.hostname)) {
    throw new Error(`blocked host ${parsed.hostname}`);
  }
  const response = await fetch(url, {
    headers: {
      "user-agent": USER_AGENT,
      accept,
      "accept-language": "en-US,en;q=0.9",
    },
    redirect: "follow",
    signal: AbortSignal.timeout(15_000),
  });
  const finalUrl = new URL(response.url);
  if (!ALLOWED_HOSTS.has(finalUrl.hostname)) {
    throw new Error(`redirected off allowlist: ${finalUrl.hostname}`);
  }
  const text = (await response.text()).slice(0, 2_000_000);
  return { ok: response.ok, status: response.status, text, url: response.url };
}

function result(
  platform: PlatformId,
  query: string,
  traces: PromoTrace[],
  note: string,
  status?: PlatformStatus,
): PlatformResult {
  const codes = [...new Set(traces.flatMap((trace) => trace.codes))];
  const resolved: PlatformStatus =
    status ?? (traces.length > 0 ? "found" : "none");
  return {
    platform,
    label: PLATFORM_LABEL[platform],
    group: "core",
    kind: "promo",
    status: resolved,
    query,
    traces,
    codes,
    note,
  };
}

function unavailable(platform: PlatformId, query: string, note: string): PlatformResult {
  return result(platform, query, [], note, "unavailable");
}

export function parseRssItems(xml: string): Array<{
  title: string;
  link: string;
  date: string | null;
  source: string;
  description: string;
}> {
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)];
  const parsed = [];
  for (const item of items) {
    const body = item[1] ?? "";
    const title = decodeEntities(tag(body, "title"));
    const link = decodeEntities(tag(body, "link")).trim();
    const date = isoDate(tag(body, "pubDate"));
    const sourceMatch = body.match(/<source[^>]*>([\s\S]*?)<\/source>/);
    const source = decodeEntities(sourceMatch?.[1] ?? "");
    const description = decodeEntities(tag(body, "description"));
    const url = safeHttpUrl(link);
    if (!title || !url) continue;
    parsed.push({ title: clip(title, 180), link: url, date, source, description });
  }
  return parsed;
}

function tag(xml: string, name: string): string {
  const match = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`));
  return match?.[1] ?? "";
}

function toTrace(
  item: {
    title: string;
    link: string;
    date: string | null;
    source: string;
    description: string;
  },
  fallbackSource: string,
): PromoTrace {
  const blob = `${item.title} ${item.description}`;
  return {
    title: item.title,
    url: item.link,
    date: item.date,
    snippet: clip(item.description || item.title),
    codes: extractCodes(blob),
    source: item.source || fallbackSource,
  };
}

async function googleNews(query: string): Promise<FetchResult> {
  const url =
    "https://news.google.com/rss/search?q=" +
    encodeURIComponent(query) +
    "&hl=en-US&gl=US&ceid=US:en";
  return fetchPublic(url, "application/rss+xml, application/xml, text/xml");
}

async function searchFacebook(input: ResearchInput): Promise<PlatformResult> {
  const query = `${queryParts(input)} site:facebook.com`;
  try {
    const fetched = await googleNews(query);
    if (!fetched.ok || !fetched.text.includes("<rss")) {
      return unavailable("facebook", query, "Facebook 公开检索没有返回可用结果。");
    }
    const traces = parseRssItems(fetched.text)
      .filter((item) => {
        const blob = `${item.title} ${item.description} ${item.source}`;
        const facebook =
          /facebook/i.test(item.source) || /facebook/i.test(item.title);
        return facebook && matchesQuery(blob, input) && hasPromoSignal(item.title);
      })
      .slice(0, 8)
      .map((item) => toTrace(item, "Facebook"));
    return result(
      "facebook",
      query,
      traces,
      traces.length
        ? "来自 Google 资讯中收录的公开 Facebook 帖文。"
        : "未发现该品牌在 Facebook 上的公开促销记录。",
    );
  } catch {
    return unavailable("facebook", query, "Facebook 公开检索失败。");
  }
}

async function searchGoogle(input: ResearchInput): Promise<PlatformResult> {
  const query = `${queryParts(input, "promo OR coupon OR \"promo code\" OR discount")}`;
  try {
    const fetched = await googleNews(query);
    if (!fetched.ok || !fetched.text.includes("<rss")) {
      return unavailable("google", query, "Google 公开检索没有返回可用结果。");
    }
    const traces = parseRssItems(fetched.text)
      .filter((item) => {
        const blob = `${item.title} ${item.description}`;
        return matchesQuery(blob, input) && hasPromoSignal(blob);
      })
      .slice(0, 8)
      .map((item) => toTrace(item, "Google"));
    return result(
      "google",
      query,
      traces,
      traces.length
        ? "来自 Google 公开资讯检索。"
        : "未发现该品牌在 Google 公开资讯中的促销记录。",
    );
  } catch {
    return unavailable("google", query, "Google 公开检索失败。");
  }
}

async function searchYouTube(input: ResearchInput): Promise<PlatformResult> {
  const query = queryParts(input, "promo code OR coupon OR discount");
  const url =
    "https://www.youtube.com/results?search_query=" + encodeURIComponent(query);
  try {
    const fetched = await fetchPublic(url, "text/html");
    if (!fetched.ok) {
      return unavailable("youtube", query, "YouTube 公开检索失败。");
    }
    let parsed = parseYouTube(fetched.text);
    if (parsed.length === 0) {
      const retry = await fetchPublic(url, "text/html");
      if (retry.ok) parsed = parseYouTube(retry.text);
      else if (!fetched.text.includes("ytInitialData")) {
        return unavailable("youtube", query, "YouTube 公开检索没有返回可用结果。");
      }
    }
    const traces = parsed
      .filter((trace) => matchesQuery(`${trace.title} ${trace.snippet}`, input))
      .filter((trace) => hasPromoSignal(`${trace.title} ${trace.snippet}`))
      .slice(0, 8);
    return result(
      "youtube",
      query,
      traces,
      traces.length
        ? "来自 YouTube 公开搜索结果。"
        : "未发现该品牌在 YouTube 上的公开促销视频。",
    );
  } catch {
    return unavailable("youtube", query, "YouTube 公开检索失败。");
  }
}

function parseYouTube(html: string): PromoTrace[] {
  const marker = "var ytInitialData = ";
  const start = html.indexOf(marker);
  if (start < 0) return [];
  const jsonStart = start + marker.length;
  const jsonEnd = html.indexOf(";</script>", jsonStart);
  if (jsonEnd < 0) return [];
  let data: unknown;
  try {
    data = JSON.parse(html.slice(jsonStart, jsonEnd));
  } catch {
    return [];
  }
  const traces: PromoTrace[] = [];
  const seen = new Set<string>();
  walkVideos(data, (video) => {
    if (!video.videoId || seen.has(video.videoId)) return;
    seen.add(video.videoId);
    const url = `https://www.youtube.com/watch?v=${video.videoId}`;
    traces.push({
      title: clip(video.title, 180),
      url,
      date: video.published,
      snippet: clip(video.snippet || video.title),
      codes: extractCodes(`${video.title} ${video.snippet}`),
      source: "YouTube",
    });
  });
  return traces;
}

function walkVideos(
  node: unknown,
  visit: (video: {
    videoId: string;
    title: string;
    published: string | null;
    snippet: string;
  }) => void,
): void {
  if (Array.isArray(node)) {
    for (const child of node) walkVideos(child, visit);
    return;
  }
  if (!node || typeof node !== "object") return;
  const record = node as Record<string, unknown>;
  const renderer = record.videoRenderer;
  if (renderer && typeof renderer === "object") {
    const video = renderer as Record<string, unknown>;
    const videoId = typeof video.videoId === "string" ? video.videoId : "";
    const title = runsText(video.title);
    const published = simpleText(video.publishedTimeText);
    const snippet = runsText(video.detailedMetadataSnippets) || runsText(video.descriptionSnippet);
    if (videoId && title) visit({ videoId, title, published, snippet });
  }
  for (const value of Object.values(record)) walkVideos(value, visit);
}

function runsText(value: unknown): string {
  if (!value || typeof value !== "object") return "";
  const record = value as Record<string, unknown>;
  if (typeof record.simpleText === "string") return record.simpleText;
  if (Array.isArray(record.runs)) {
    return record.runs
      .map((run) =>
        run && typeof run === "object" && typeof (run as { text?: unknown }).text === "string"
          ? (run as { text: string }).text
          : "",
      )
      .join("");
  }
  return "";
}

function simpleText(value: unknown): string | null {
  if (!value || typeof value !== "object") return null;
  const text = (value as { simpleText?: unknown }).simpleText;
  return typeof text === "string" && text ? text : null;
}

async function searchReddit(input: ResearchInput): Promise<PlatformResult> {
  const query = queryParts(input, "promo OR coupon OR code OR deal");
  const endpoints = [
    "https://www.reddit.com/search.json?q=" +
      encodeURIComponent(query) +
      "&limit=10&sort=relevance&t=all",
    "https://old.reddit.com/search.json?q=" +
      encodeURIComponent(query) +
      "&limit=10&sort=relevance&t=all",
  ];
  let lastStatus = 0;
  for (const endpoint of endpoints) {
    try {
      const fetched = await fetchPublic(endpoint, "application/json");
      lastStatus = fetched.status;
      if (!fetched.ok) continue;
      const traces = parseReddit(fetched.text)
        .filter((trace) => matchesQuery(`${trace.title} ${trace.snippet}`, input))
        .slice(0, 8);
      return result(
        "reddit",
        query,
        traces,
        traces.length
          ? "来自 Reddit 公开搜索。"
          : "未发现该品牌在 Reddit 上的公开促销记录。",
      );
    } catch {
      lastStatus = lastStatus || 0;
    }
  }
  return unavailable(
    "reddit",
    query,
    lastStatus
      ? `Reddit 公开检索被拒绝（HTTP ${lastStatus}）。`
      : "Reddit 公开检索失败。",
  );
}

function parseReddit(text: string): PromoTrace[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return [];
  }
  const children =
    data &&
    typeof data === "object" &&
    (data as { data?: { children?: unknown } }).data &&
    Array.isArray((data as { data: { children: unknown[] } }).data.children)
      ? (data as { data: { children: Array<{ data?: Record<string, unknown> }> } }).data
          .children
      : [];
  const traces: PromoTrace[] = [];
  for (const child of children) {
    const post = child.data;
    if (!post) continue;
    const title = typeof post.title === "string" ? post.title : "";
    const permalink = typeof post.permalink === "string" ? post.permalink : "";
    const selftext = typeof post.selftext === "string" ? post.selftext : "";
    const created = typeof post.created_utc === "number" ? post.created_utc : null;
    const url = safeHttpUrl(`https://www.reddit.com${permalink}`);
    if (!title || !url) continue;
    traces.push({
      title: clip(title, 180),
      url,
      date: created ? new Date(created * 1000).toISOString().slice(0, 10) : null,
      snippet: clip(selftext || title),
      codes: extractCodes(`${title} ${selftext}`),
      source: "Reddit",
    });
  }
  return traces;
}

async function searchSlickdeals(input: ResearchInput): Promise<PlatformResult> {
  const query = queryParts(input);
  const url =
    "https://slickdeals.net/newsearch.php?q=" +
    encodeURIComponent(query) +
    "&searcharea=deals&searchin=first";
  try {
    const fetched = await fetchPublic(url, "text/html");
    if (!fetched.ok) {
      return unavailable("slickdeals", query, "Slickdeals 公开检索失败。");
    }
    const traces = parseSlickdeals(fetched.text).filter((trace) =>
      matchesQuery(`${trace.title} ${trace.snippet}`, input),
    );
    const coded = await searchSlickdealsCodes(input);
    const merged = dedupeTraces([...coded, ...traces])
      .sort((a, b) => Number(b.codes.length > 0) - Number(a.codes.length > 0))
      .slice(0, 8);
    return result(
      "slickdeals",
      query,
      merged,
      merged.length
        ? "来自 Slickdeals 公开优惠搜索。"
        : "未发现该品牌在 Slickdeals 上的公开促销记录。",
    );
  } catch {
    return unavailable("slickdeals", query, "Slickdeals 公开检索失败。");
  }
}

async function searchSlickdealsCodes(input: ResearchInput): Promise<PromoTrace[]> {
  const url =
    "https://slickdeals.net/newsearch.php?q=" +
    encodeURIComponent(queryParts(input, "promo code")) +
    "&searcharea=deals&searchin=first";
  try {
    const fetched = await fetchPublic(url, "text/html");
    if (!fetched.ok) return [];
    return parseSlickdeals(fetched.text).filter((trace) =>
      matchesQuery(`${trace.title} ${trace.snippet}`, input),
    );
  } catch {
    return [];
  }
}

function parseSlickdeals(html: string): PromoTrace[] {
  const chunks = html.split('data-qa="search-feed-item"').slice(1);
  const traces: PromoTrace[] = [];
  const seen = new Set<string>();
  for (const chunk of chunks) {
    const href = chunk.match(/href="(\/f\/[^"]+)"/)?.[1];
    const titleHtml = chunk.match(
      /dealCardListViewV3__title[^>]*>([\s\S]*?)<\/a>/,
    )?.[1];
    const date =
      chunk.match(/slickdealsTimestamp" title="([^"]+)"/)?.[1] ??
      chunk.match(/slickdealsTimestamp"[^>]*>([^<]+)</)?.[1] ??
      null;
    const price = chunk.match(/dealCardListViewV3__finalPrice[^>]*>([^<]+)</)?.[1] ?? "";
    if (!href || !titleHtml) continue;
    const url = safeHttpUrl(href.replace(/&amp;/g, "&"));
    const title = clip(decodeEntities(titleHtml), 180);
    if (!url || !title || seen.has(url)) continue;
    seen.add(url);
    const snippet = clip([price, title].filter(Boolean).join(" · "));
    traces.push({
      title,
      url,
      date: date ? clip(date, 40) : null,
      snippet,
      codes: extractCodes(title),
      source: "Slickdeals",
    });
  }
  return traces;
}

async function searchDeals(input: ResearchInput): Promise<PlatformResult> {
  const query = queryParts(input, "promo code OR coupon");
  const traces: PromoTrace[] = [];
  const notes: string[] = [];
  let reached = false;

  const slug = input.brand.toLowerCase().replace(/[^a-z0-9]+/g, "");
  if (slug) {
    const couponUrl = `https://couponfollow.com/site/${slug}.com`;
    try {
      const fetched = await fetchPublic(couponUrl, "text/html");
      if (fetched.status === 404) {
        reached = true;
        notes.push("CouponFollow 没有该品牌页面。");
      } else if (fetched.ok) {
        reached = true;
        traces.push(...parseCouponFollow(fetched.text, couponUrl, input));
      }
    } catch {
      notes.push("CouponFollow 检索失败。");
    }
  }

  try {
    const newsUrl =
      "https://www.bing.com/news/search?q=" +
      encodeURIComponent(query) +
      "&format=rss";
    const fetched = await fetchPublic(newsUrl, "application/rss+xml, application/xml");
    if (fetched.ok && fetched.text.includes("<rss")) {
      reached = true;
      const news = parseRssItems(fetched.text)
        .filter((item) => {
          const blob = `${item.title} ${item.description}`;
          return matchesQuery(blob, input) && hasPromoSignal(blob);
        })
        .slice(0, 6)
        .map((item) => toTrace(item, "Bing News"));
      traces.push(...news);
    }
  } catch {
    notes.push("优惠资讯检索失败。");
  }

  const unique = dedupeTraces(traces).slice(0, 8);
  if (!reached && unique.length === 0) {
    return unavailable("deals", query, notes.join(" ") || "其他优惠站公开检索失败。");
  }
  return result(
    "deals",
    query,
    unique,
    unique.length
      ? "来自 CouponFollow 与公开优惠资讯。"
      : "未发现该品牌在其他优惠站上的公开促销记录。",
  );
}

function parseCouponFollow(
  html: string,
  pageUrl: string,
  input: ResearchInput,
): PromoTrace[] {
  const titles = [...html.matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>/g)]
    .map((match) => clip(decodeEntities(match[1] ?? ""), 180))
    .filter((title) => title && matchesQuery(title, input));
  return titles.slice(0, 6).map((title) => ({
    title,
    url: pageUrl,
    date: null,
    snippet: title,
    codes: extractCodes(title),
    source: "CouponFollow",
  }));
}

function dedupeTraces(traces: PromoTrace[]): PromoTrace[] {
  const seen = new Set<string>();
  const unique: PromoTrace[] = [];
  for (const trace of traces) {
    const key = `${trace.source}|${trace.title}|${trace.url}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(trace);
  }
  return unique;
}
