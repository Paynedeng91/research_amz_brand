const form = document.querySelector("#research-form");
const statusEl = document.querySelector("#status");
const resultsEl = document.querySelector("#results");
const submit = document.querySelector("#submit");

const STATUS_LABEL = {
  found: "发现公开痕迹",
  none: "无公开记录",
  unavailable: "未能完成公开检索",
};

const FILTERS = ["found", "none", "unavailable"];

let currentReport = null;
let selectedFilter = null;

const GROUP_LABEL = {
  core: "原有平台",
  community: "优惠聚合与社区",
  coupon: "优惠券与返现",
  editorial: "品类与编辑推荐",
  price: "Amazon 价格历史",
};

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const brand = document.querySelector("#brand").value.trim();
  const asin = document.querySelector("#asin").value.trim();
  const sku = document.querySelector("#sku").value.trim();
  const promoCode = document.querySelector("#promoCode").value.trim();
  if (!brand) {
    statusEl.textContent = "请填写品牌名称。";
    return;
  }

  submit.disabled = true;
  statusEl.textContent = "正在检索各平台公开痕迹…";
  resultsEl.hidden = true;
  resultsEl.replaceChildren();

  try {
    const response = await fetch("/api/research", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ brand, asin, sku, promoCode }),
    });
    const payload = await response.json();
    if (!response.ok) {
      statusEl.textContent = payload.error || "检索失败。";
      return;
    }
    render(payload);
    statusEl.textContent = `已完成「${payload.brand}」的公开检索。`;
  } catch {
    statusEl.textContent = "无法连接调研服务。";
  } finally {
    submit.disabled = false;
  }
});

function render(report) {
  currentReport = report;
  selectedFilter = null;
  paintResults();
}

function paintResults() {
  const report = currentReport;
  if (!report) return;
  resultsEl.hidden = false;
  resultsEl.replaceChildren();

  const summary = document.createElement("div");
  summary.className = "summary";
  const found = report.platforms.filter((item) => item.status === "found").length;
  summary.append(
    pill(`品牌 ${report.brand}`),
    pill(`发现记录 ${found} / ${report.platforms.length}`),
    pill(`检索时间 ${formatTime(report.searchedAt)}`),
  );
  resultsEl.append(summary);
  resultsEl.append(renderFilters(report.platforms));

  const visible = selectedFilter
    ? report.platforms.filter((item) => item.status === selectedFilter)
    : report.platforms;

  const list = document.createElement("div");
  list.id = "result-list";
  if (!visible.length) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "这一类没有站点结果。";
    list.append(empty);
  } else {
    let currentGroup = "";
    for (const platform of visible) {
      const group = platform.group || "core";
      if (group !== currentGroup) {
        currentGroup = group;
        const heading = document.createElement("h2");
        heading.className = "group";
        heading.textContent = GROUP_LABEL[group] || group;
        list.append(heading);
      }
      list.append(renderPlatform(platform));
    }
  }
  resultsEl.append(list);
}

function renderFilters(platforms) {
  const wrap = document.createElement("div");
  wrap.className = "filters";
  wrap.setAttribute("role", "group");
  wrap.setAttribute("aria-label", "按检索结果分类");

  const all = document.createElement("button");
  all.type = "button";
  all.className = "filter-card";
  all.dataset.filter = "all";
  all.setAttribute("aria-pressed", selectedFilter ? "false" : "true");
  all.textContent = `全部(${platforms.length})`;
  all.addEventListener("click", () => {
    selectedFilter = null;
    paintResults();
  });
  wrap.append(all);

  for (const status of FILTERS) {
    const count = platforms.filter((item) => item.status === status).length;
    const card = document.createElement("button");
    card.type = "button";
    card.className = `filter-card ${status}`;
    card.dataset.filter = status;
    card.setAttribute("aria-pressed", selectedFilter === status ? "true" : "false");
    card.textContent = `${STATUS_LABEL[status]}(${count})`;
    card.addEventListener("click", () => {
      selectedFilter = selectedFilter === status ? null : status;
      paintResults();
    });
    wrap.append(card);
  }
  return wrap;
}

function renderPlatform(platform) {
  const card = document.createElement("article");
  card.className = "platform";
  card.dataset.platform = platform.platform;

  const heading = document.createElement("h2");
  const name = document.createElement("span");
  name.textContent = platform.label;
  const badge = document.createElement("span");
  badge.className = `badge ${platform.status}`;
  badge.textContent =
    platform.kind === "price-history" && platform.status === "found"
      ? "发现价格历史"
      : STATUS_LABEL[platform.status] || platform.status;
  heading.append(name, badge);
  card.append(heading);

  const note = document.createElement("p");
  note.className = "note";
  note.textContent = platform.note;
  card.append(note);

  if (platform.codes.length) {
    const codes = document.createElement("p");
    codes.className = "codes";
    codes.textContent = `优惠码：${platform.codes.join("、")}`;
    card.append(codes);
  }

  if (!platform.traces.length) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent =
      platform.status === "unavailable" ? "该平台本次没有返回可用的公开结果。" : "无公开记录";
    card.append(empty);
    return card;
  }

  for (const trace of platform.traces) {
    card.append(renderTrace(trace));
  }
  return card;
}

function renderTrace(trace) {
  const block = document.createElement("div");
  block.className = "trace";

  const title = document.createElement("strong");
  title.textContent = trace.title;
  block.append(title);

  const meta = document.createElement("p");
  meta.className = "meta";
  meta.textContent = [trace.source, trace.date ? `日期 ${trace.date}` : "日期未标注"]
    .filter(Boolean)
    .join(" · ");
  block.append(meta);

  if (isSafeUrl(trace.url)) {
    const link = document.createElement("a");
    link.href = trace.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = shortUrl(trace.url);
    block.append(link);
  }

  if (trace.snippet && trace.snippet !== trace.title) {
    const snippet = document.createElement("p");
    snippet.textContent = trace.snippet;
    block.append(snippet);
  }

  if (trace.codes.length) {
    const codes = document.createElement("p");
    codes.textContent = `优惠码：${trace.codes.join("、")}`;
    block.append(codes);
  }
  return block;
}

function pill(text) {
  const el = document.createElement("span");
  el.className = "pill";
  el.textContent = text;
  return el;
}

function shortUrl(value) {
  try {
    const url = new URL(value);
    const path = `${url.pathname}${url.search}`;
    const shown = path.length > 56 ? `${path.slice(0, 55)}…` : path;
    return `${url.hostname}${shown}`;
  } catch {
    return value;
  }
}

function isSafeUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function formatTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}
