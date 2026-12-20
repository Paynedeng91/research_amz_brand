import {
  PLATFORM_LABEL,
  clip,
  decodeEntities,
  extractCodes,
  fetchPublic,
  mentions,
  parseRssItems,
  queryParts,
  safeHttpUrl,
  type PlatformGroup,
  type PlatformId,
  type PlatformResult,
  type PlatformStatus,
  type PromoTrace,
  type ResearchInput,
} from "./research";

type AddedSite = {
  id: PlatformId;
  group: PlatformGroup;
  kind: "promo" | "price-history";
  aliases: string[];
  newsQuery: (input: ResearchInput) => string;
  native?: (input: ResearchInput) => Promise<NativeOutcome>;
};

type NativeOutcome = {
  reached: boolean;
  blocked: boolean;
  traces: PromoTrace[];
  detail: string;
};

const SITES: AddedSite[] = [
  site("dealnews", "community", "promo", ["dealnews"], "site:dealnews.com", searchDealNews),
  site("bradsdeals", "community", "promo", ["bradsdeals", "brad's deals", "brads deals"], "site:bradsdeals.com", (input) =>
    probePage("https://www.bradsdeals.com/search?q=" + encodeURIComponent(queryParts(input)), "Brad's Deals"),
  ),
  site("bensbargains", "community", "promo", ["bensbargains", "ben's bargains"], "site:bensbargains.com", searchBens),
  site("dealigg", "community", "promo", ["dealigg"], "site:dealigg.com", searchDealigg),
  site("fatwallet", "community", "promo", ["fatwallet"], "site:fatwallet.com", searchFatWallet),
  site("woot", "community", "promo", ["woot"], "site:woot.com", (input) =>
    probePage("https://www.woot.com/search?q=" + encodeURIComponent(queryParts(input)), "Woot"),
  ),
  site("reddit-deals", "community", "promo", ["reddit", "r/deals"], "site:reddit.com/r/deals", (input) =>
    searchSubreddit("deals", input),
  ),
  site(
    "reddit-buildapcsales",
    "community",
    "promo",
    ["reddit", "r/buildapcsales"],
    "site:reddit.com/r/buildapcsales",
    (input) => searchSubreddit("buildapcsales", input),
  ),
  site("reddit-frugal", "community", "promo", ["reddit", "r/frugal"], "site:reddit.com/r/frugal", (input) =>
    searchSubreddit("frugal", input),
  ),
  site("retailmenot", "coupon", "promo", ["retailmenot"], "site:retailmenot.com", (input) =>
    probePage("https://www.retailmenot.com/view/" + slugify(input.brand) + ".com", "RetailMeNot"),
  ),
  site("coupons-com", "coupon", "promo", ["coupons.com"], "site:coupons.com", searchCouponsCom),
  site("honey", "coupon", "promo", ["honey", "joinhoney"], "site:joinhoney.com", searchHoney),
  site("rakuten", "coupon", "promo", ["rakuten"], "site:rakuten.com", searchRakuten),
  site("ibotta", "coupon", "promo", ["ibotta"], "site:ibotta.com", (input) =>
    probePage("https://www.ibotta.com/search?q=" + encodeURIComponent(queryParts(input)), "Ibotta"),
  ),
  site(
    "capital-one-shopping",
    "coupon",
    "promo",
    ["capital one shopping", "capitaloneshopping"],
    "site:capitaloneshopping.com",
    (input) =>
      probePage(
        "https://capitaloneshopping.com/search?query=" + encodeURIComponent(queryParts(input)),
        "Capital One Shopping",
      ),
  ),
  site("couponfollow", "coupon", "promo", ["couponfollow"], "site:couponfollow.com", searchCouponFollow),
  site("dealspotr", "coupon", "promo", ["dealspotr"], "site:dealspotr.com", (input) =>
    probePage("https://dealspotr.com/promo-codes/" + slugify(input.brand) + ".com", "Dealspotr"),
  ),
  site("hip2save", "editorial", "promo", ["hip2save"], "site:hip2save.com", (input) =>
    searchWordPress("https://hip2save.com/?s=", "hip2save.com", "Hip2Save", input),
  ),
  site(
    "krazy-coupon-lady",
    "editorial",
    "promo",
    ["krazy coupon lady", "thekrazycouponlady"],
    "site:thekrazycouponlady.com",
    (input) =>
      searchWordPress(
        "https://thekrazycouponlady.com/?s=",
        "thekrazycouponlady.com",
        "Krazy Coupon Lady",
        input,
      ),
  ),
  site("9to5toys", "editorial", "promo", ["9to5toys"], "site:9to5toys.com", (input) =>
    searchWordPress("https://9to5toys.com/?s=", "9to5toys.com", "9to5Toys", input),
  ),
  site("techbargains", "editorial", "promo", ["techbargains"], "site:techbargains.com", (input) =>
    probePage("https://www.techbargains.com/search?q=" + encodeURIComponent(queryParts(input)), "TechBargains"),
  ),
  site("verge", "editorial", "promo", ["the verge", "theverge"], "site:theverge.com", searchVerge),
  site("cnet", "editorial", "promo", ["cnet"], "site:cnet.com", (input) =>
    probePage("https://www.cnet.com/search/?query=" + encodeURIComponent(queryParts(input, "deal")), "CNET"),
  ),
  site("wirecutter", "editorial", "promo", ["wirecutter"], "site:nytimes.com/wirecutter", (input) =>
    probePage("https://www.nytimes.com/wirecutter/search/?s=" + encodeURIComponent(queryParts(input)), "Wirecutter"),
  ),
  site("groupon", "editorial", "promo", ["groupon"], "site:groupon.com", (input) =>
    probePage("https://www.groupon.com/search?query=" + encodeURIComponent(queryParts(input)), "Groupon"),
  ),
  site("camelcamelcamel", "price", "price-history", ["camelcamelcamel"], "site:camelcamelcamel.com", (input) =>
    probePage("https://camelcamelcamel.com/search?sq=" + encodeURIComponent(queryParts(input)), "CamelCamelCamel"),
  ),
  site("keepa", "price", "price-history", ["keepa"], "site:keepa.com", searchKeepa),
];

export async function searchAddedSite(
  platform: PlatformId,
  input: ResearchInput,
): Promise<PlatformResult> {
  const spec = SITES.find((site) => site.id === platform);
  if (!spec) {
    return finish(platform, "core", "promo", queryParts(input), [], "未知站点。", "unavailable");
  }
  return searchSite(spec, input);
}

function site(
  id: PlatformId,
  group: PlatformGroup,
  kind: "promo" | "price-history",
  aliases: string[],
  newsSuffix: string,
  native?: (input: ResearchInput) => Promise<NativeOutcome>,
): AddedSite {
  return {
    id,
    group,
    kind,
    aliases,
    newsQuery: (input) => `${queryParts(input)} ${newsSuffix}`,
    native,
  };
}

async function searchSite(spec: AddedSite, input: ResearchInput): Promise<PlatformResult> {
  const query = spec.newsQuery(input);
  let native: NativeOutcome | null = null;
  if (spec.native) {
    try {
      native = await spec.native(input);
    } catch {
      native = { reached: false, blocked: true, traces: [], detail: "站点页面检索失败。" };
    }
  }

  if (native?.traces.length) {
    return finish(
      spec.id,
      spec.group,
      spec.kind,
      query,
      native.traces.slice(0, 8),
      noteFor(spec, native.detail || "来自该站点的公开页面。"),
    );
  }

  const news = await searchNews(spec, input);
  if (news.traces.length) {
    const prefix = native?.blocked ? "站点页面未能直接检索，改用公开资讯索引。" : "来自公开资讯索引。";
    return finish(spec.id, spec.group, spec.kind, query, news.traces, noteFor(spec, prefix));
  }

  if (news.reached || native?.reached) {
    const emptyNote =
      spec.id === "fatwallet" && native?.detail
        ? native.detail
        : native?.blocked || (native?.reached && native.traces.length === 0 && native.detail.includes("没有"))
          ? `${native.detail} 公开资讯索引也没有该品牌记录。`
          : "未发现该品牌在此站点的公开记录。";
    const emptyStatus = native?.blocked && !news.traces.length ? "unavailable" : "none";
    return finish(spec.id, spec.group, spec.kind, query, [], noteFor(spec, emptyNote), emptyStatus);
  }

  const reason = [native?.detail, news.detail].filter(Boolean).join(" ") || "公开检索失败。";
  return finish(spec.id, spec.group, spec.kind, query, [], noteFor(spec, reason), "unavailable");
}

async function searchNews(
  spec: AddedSite,
  input: ResearchInput,
): Promise<{ reached: boolean; traces: PromoTrace[]; detail: string }> {
  const url =
    "https://news.google.com/rss/search?q=" +
    encodeURIComponent(spec.newsQuery(input)) +
    "&hl=en-US&gl=US&ceid=US:en";
  let lastDetail = "公开资讯索引检索失败。";
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const fetched = await fetchPublic(url, "application/rss+xml, application/xml, text/xml");
      if (!fetched.ok || !fetched.text.includes("<rss")) {
        lastDetail = `公开资讯索引返回 HTTP ${fetched.status}。`;
        continue;
      }
      const traces = parseRssItems(fetched.text)
        .filter((item) => {
          const blob = `${item.title} ${item.description} ${item.source}`;
          return mentions(blob, input.brand) && matchesAlias(blob, spec.aliases);
        })
        .slice(0, 8)
        .map((item) => ({
          title: item.title,
          url: item.link,
          date: item.date,
          snippet: clip(item.description || item.title),
          codes: extractCodes(`${item.title} ${item.description}`),
          source: item.source || PLATFORM_LABEL[spec.id],
        }));
      return { reached: true, traces, detail: "" };
    } catch {
      lastDetail = "公开资讯索引检索失败。";
    }
  }
  return { reached: false, traces: [], detail: lastDetail };
}

async function searchDealNews(input: ResearchInput): Promise<NativeOutcome> {
  const fetched = await fetchPublic(
    "https://www.dealnews.com/?rss=1&sort=time",
    "application/rss+xml, application/xml, text/xml",
  );
  if (!fetched.ok || !fetched.text.includes("<rss")) {
    return blocked(fetched.status, "DealNews RSS");
  }
  const traces = parseRssItems(fetched.text)
    .filter((item) => mentions(`${item.title} ${item.description}`, input.brand))
    .slice(0, 8)
    .map((item) => traceFrom(item.title, item.link, item.date, item.description, "DealNews"));
  return { reached: true, blocked: false, traces, detail: "来自 DealNews 公开 RSS。" };
}

async function searchBens(input: ResearchInput): Promise<NativeOutcome> {
  const url = "https://bensbargains.com/search/?q=" + encodeURIComponent(queryParts(input));
  const fetched = await fetchPublic(url, "text/html");
  if (isBlocked(fetched.status, fetched.text)) return blocked(fetched.status, "Ben's Bargains");
  const traces = anchors(fetched.text, "https://bensbargains.com")
    .filter((item) => item.url.includes("/bargain/") && mentions(item.title, input.brand))
    .slice(0, 8)
    .map((item) => traceFrom(item.title, item.url, null, item.title, "Ben's Bargains"));
  return { reached: true, blocked: false, traces, detail: "来自 Ben's Bargains 公开搜索。" };
}

async function searchDealigg(input: ResearchInput): Promise<NativeOutcome> {
  const url = "https://www.dealigg.com/search.php?search=" + encodeURIComponent(queryParts(input));
  const fetched = await fetchPublic(url, "text/html");
  if (isBlocked(fetched.status, fetched.text)) return blocked(fetched.status, "Dealigg");
  const traces = anchors(fetched.text, "https://www.dealigg.com")
    .filter((item) => item.url.includes("/story-") && mentions(`${item.title} ${item.url}`, input.brand))
    .filter((item) => item.title.length > 12 && mentions(item.title, input.brand))
    .slice(0, 8)
    .map((item) => traceFrom(item.title, item.url, null, item.title, "Dealigg"));
  return { reached: true, blocked: false, traces, detail: "来自 Dealigg 公开搜索。" };
}

async function searchFatWallet(input: ResearchInput): Promise<NativeOutcome> {
  const fetched = await fetchPublic("https://www.fatwallet.com/", "text/html");
  const finalHost = new URL(fetched.url).hostname;
  if (finalHost.endsWith("rakuten.com")) {
    return {
      reached: true,
      blocked: false,
      traces: [],
      detail: "fatwallet.com 已跳转到 Rakuten，没有独立的公开 FatWallet 站点。Rakuten 会单独检索。",
    };
  }
  if (isBlocked(fetched.status, fetched.text)) return blocked(fetched.status, "FatWallet");
  const traces = anchors(fetched.text, "https://www.fatwallet.com")
    .filter((item) => mentions(item.title, input.brand))
    .slice(0, 8)
    .map((item) => traceFrom(item.title, item.url, null, item.title, "FatWallet"));
  return { reached: true, blocked: false, traces, detail: "来自 FatWallet 公开页面。" };
}

async function searchSubreddit(subreddit: string, input: ResearchInput): Promise<NativeOutcome> {
  const url =
    `https://www.reddit.com/r/${subreddit}/search.json?q=` +
    encodeURIComponent(queryParts(input)) +
    "&restrict_sr=1&limit=8&sort=relevance&t=all";
  const fetched = await fetchPublic(url, "application/json");
  if (!fetched.ok) return blocked(fetched.status, `Reddit r/${subreddit}`);
  let data: unknown;
  try {
    data = JSON.parse(fetched.text);
  } catch {
    return { reached: false, blocked: true, traces: [], detail: `Reddit r/${subreddit} 没有返回可用结果。` };
  }
  const children =
    data && typeof data === "object"
      ? ((data as { data?: { children?: Array<{ data?: Record<string, unknown> }> } }).data?.children ?? [])
      : [];
  const traces: PromoTrace[] = [];
  for (const child of children) {
    const post = child.data;
    if (!post || typeof post.title !== "string") continue;
    const permalink = typeof post.permalink === "string" ? post.permalink : "";
    const link = safeHttpUrl(`https://www.reddit.com${permalink}`);
    if (!link || !mentions(`${post.title} ${String(post.selftext ?? "")}`, input.brand)) continue;
    const created = typeof post.created_utc === "number" ? post.created_utc : null;
    traces.push(
      traceFrom(
        post.title,
        link,
        created ? new Date(created * 1000).toISOString().slice(0, 10) : null,
        typeof post.selftext === "string" ? post.selftext : post.title,
        `Reddit r/${subreddit}`,
      ),
    );
  }
  return { reached: true, blocked: false, traces: traces.slice(0, 8), detail: `来自 Reddit r/${subreddit} 公开搜索。` };
}

async function searchCouponsCom(input: ResearchInput): Promise<NativeOutcome> {
  const slug = slugify(input.brand);
  const url = `https://www.coupons.com/coupon-codes/${slug}`;
  const fetched = await fetchPublic(url, "text/html");
  if (fetched.status === 404) {
    return { reached: true, blocked: false, traces: [], detail: "Coupons.com 没有该品牌页面。" };
  }
  if (isBlocked(fetched.status, fetched.text)) return blocked(fetched.status, "Coupons.com");
  const title = pageTitle(fetched.text);
  if (!mentions(`${title} ${fetched.text.slice(0, 4000)}`, input.brand)) {
    return { reached: true, blocked: false, traces: [], detail: "Coupons.com 页面未提到该品牌。" };
  }
  return {
    reached: true,
    blocked: false,
    traces: [traceFrom(title || `${input.brand} Coupons.com`, fetched.url, null, title, "Coupons.com")],
    detail: "来自 Coupons.com 公开品牌页。",
  };
}

async function searchHoney(input: ResearchInput): Promise<NativeOutcome> {
  const slug = slugify(input.brand);
  const url = `https://www.joinhoney.com/shop/${slug}`;
  const fetched = await fetchPublic(url, "text/html");
  if (fetched.status === 404) {
    return { reached: true, blocked: false, traces: [], detail: "Honey 没有该品牌页面。" };
  }
  if (isBlocked(fetched.status, fetched.text)) return blocked(fetched.status, "Honey");
  const title = pageTitle(fetched.text);
  if (!mentions(`${title} ${fetched.text}`, input.brand)) {
    return { reached: true, blocked: false, traces: [], detail: "Honey 页面未提到该品牌。" };
  }
  const codes = [...fetched.text.matchAll(/"code"\s*:\s*"([A-Za-z0-9][A-Za-z0-9_-]{3,23})"/g)]
    .map((match) => match[1]?.toUpperCase() ?? "")
    .filter((code) => code && (/\d/.test(code) || code === code.toUpperCase()))
    .slice(0, 8);
  const item = traceFrom(title || `${input.brand} Honey`, fetched.url, null, title, "Honey");
  item.codes = [...new Set([...item.codes, ...codes])].slice(0, 8);
  return { reached: true, blocked: false, traces: [item], detail: "来自 Honey 公开品牌页。" };
}

async function searchRakuten(input: ResearchInput): Promise<NativeOutcome> {
  const slug = slugify(input.brand);
  const url = `https://www.rakuten.com/shop/${slug}`;
  const fetched = await fetchPublic(url, "text/html");
  if (fetched.status === 404) {
    return { reached: true, blocked: false, traces: [], detail: "Rakuten 没有该品牌店铺页。" };
  }
  if (isBlocked(fetched.status, fetched.text)) return blocked(fetched.status, "Rakuten");
  const title = pageTitle(fetched.text);
  if (!mentions(`${title} ${fetched.url} ${fetched.text.slice(0, 5000)}`, input.brand)) {
    return { reached: true, blocked: false, traces: [], detail: "Rakuten 页面未提到该品牌。" };
  }
  return {
    reached: true,
    blocked: false,
    traces: [traceFrom(title || `${input.brand} Rakuten`, fetched.url, null, title, "Rakuten")],
    detail: "来自 Rakuten 公开店铺页。",
  };
}

async function searchCouponFollow(input: ResearchInput): Promise<NativeOutcome> {
  const slug = slugify(input.brand);
  const url = `https://couponfollow.com/site/${slug}.com`;
  const fetched = await fetchPublic(url, "text/html");
  if (fetched.status === 404) {
    return { reached: true, blocked: false, traces: [], detail: "CouponFollow 没有该品牌页面。" };
  }
  if (isBlocked(fetched.status, fetched.text)) return blocked(fetched.status, "CouponFollow");
  const titles = [...fetched.text.matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>/g)]
    .map((match) => clip(decodeEntities(match[1] ?? ""), 180))
    .filter((title) => mentions(title, input.brand));
  const traces = titles.slice(0, 6).map((title) => traceFrom(title, url, null, title, "CouponFollow"));
  return { reached: true, blocked: false, traces, detail: "来自 CouponFollow 公开品牌页。" };
}

async function searchWordPress(
  base: string,
  host: string,
  source: string,
  input: ResearchInput,
): Promise<NativeOutcome> {
  const url = base + encodeURIComponent(queryParts(input));
  const fetched = await fetchPublic(url, "text/html");
  if (isBlocked(fetched.status, fetched.text)) return blocked(fetched.status, source);
  const traces = anchors(fetched.text, `https://${host}`)
    .filter((item) => mentions(item.title, input.brand) && item.title.length > 12)
    .slice(0, 8)
    .map((item) => traceFrom(item.title, item.url, null, item.title, source));
  return { reached: true, blocked: false, traces, detail: `来自 ${source} 公开搜索。` };
}

async function searchVerge(input: ResearchInput): Promise<NativeOutcome> {
  const url = "https://www.theverge.com/search?q=" + encodeURIComponent(queryParts(input, "deal"));
  const fetched = await fetchPublic(url, "text/html");
  if (isBlocked(fetched.status, fetched.text)) return blocked(fetched.status, "The Verge");
  const traces = anchors(fetched.text, "https://www.theverge.com")
    .filter((item) => mentions(item.title, input.brand) && /\/\d{4}\//.test(item.url))
    .slice(0, 8)
    .map((item) => traceFrom(item.title, item.url, null, item.title, "The Verge"));
  return { reached: true, blocked: false, traces, detail: "来自 The Verge 公开搜索。" };
}

async function probePage(url: string, name: string): Promise<NativeOutcome> {
  const fetched = await fetchPublic(url, "text/html");
  if (fetched.status === 404) {
    return { reached: false, blocked: true, traces: [], detail: `${name} 没有对应的公开搜索页。` };
  }
  if (isBlocked(fetched.status, fetched.text)) return blocked(fetched.status, name);
  return {
    reached: true,
    blocked: false,
    traces: [],
    detail: `${name} 公开页面没有返回可解析的品牌结果。`,
  };
}

async function searchKeepa(input: ResearchInput): Promise<NativeOutcome> {
  const fetched = await fetchPublic("https://keepa.com/", "text/html");
  if (isBlocked(fetched.status, fetched.text)) return blocked(fetched.status, "Keepa");
  if (!mentions(fetched.text, input.brand)) {
    return {
      reached: false,
      blocked: true,
      traces: [],
      detail: "Keepa 搜索页需要脚本，公开抓取没有返回该品牌的价格记录。",
    };
  }
  return { reached: true, blocked: false, traces: [], detail: "Keepa 页面未列出该品牌记录。" };
}

function noteFor(spec: AddedSite, note: string): string {
  if (spec.kind !== "price-history") return note;
  return `Amazon 价格历史，不是站外促销痕迹。${note}`;
}

function finish(
  platform: PlatformId,
  group: PlatformGroup,
  kind: "promo" | "price-history",
  query: string,
  traces: PromoTrace[],
  note: string,
  status?: PlatformStatus,
): PlatformResult {
  const codes = [...new Set(traces.flatMap((trace) => trace.codes))];
  return {
    platform,
    label: PLATFORM_LABEL[platform],
    group,
    kind,
    status: status ?? (traces.length > 0 ? "found" : "none"),
    query,
    traces,
    codes,
    note,
  };
}

function blocked(status: number, name: string): NativeOutcome {
  return {
    reached: false,
    blocked: true,
    traces: [],
    detail:
      status === 200
        ? `${name} 公开检索被拦截，页面要求验证。`
        : `${name} 公开检索被拒绝（HTTP ${status}）。`,
  };
}

function isBlocked(status: number, text: string): boolean {
  if (status === 403 || status === 429 || status === 202 || status >= 500) return true;
  const head = text.slice(0, 1500).toLowerCase();
  return head.includes("just a moment") || head.includes("client challenge") || head.includes("attention required");
}

function matchesAlias(text: string, aliases: string[]): boolean {
  const lower = text.toLowerCase();
  return aliases.some((alias) => lower.includes(alias.toLowerCase()));
}

function slugify(brand: string): string {
  return brand.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function pageTitle(html: string): string {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return match ? clip(decodeEntities(match[1] ?? ""), 180) : "";
}

function anchors(html: string, base: string): Array<{ title: string; url: string }> {
  const found: Array<{ title: string; url: string }> = [];
  const seen = new Set<string>();
  for (const match of html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)) {
    const url = safeHttpUrl(new URL(decodeEntities(match[1] ?? ""), base).toString());
    const title = clip(decodeEntities(match[2] ?? ""), 180);
    if (!url || !title || seen.has(url)) continue;
    seen.add(url);
    found.push({ title, url });
  }
  return found;
}

function traceFrom(
  title: string,
  url: string,
  date: string | null,
  snippet: string,
  source: string,
): PromoTrace {
  return {
    title: clip(title, 180),
    url,
    date,
    snippet: clip(snippet || title),
    codes: extractCodes(`${title} ${snippet}`),
    source,
  };
}
