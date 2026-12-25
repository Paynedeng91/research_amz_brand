const SECTIONS = {
  menus: { titleField: "menu", titleLabel: "菜单", empty: "还没有家庭日常菜单。" },
  entertainment: { titleField: "project", titleLabel: "项目", empty: "还没有娱乐项目。" },
};

const state = { csrf: "", username: "" };

function $(id) {
  return document.getElementById(id);
}

async function api(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (state.csrf && options.method && options.method !== "GET") {
    headers.set("X-CSRF-Token", state.csrf);
  }
  const response = await fetch(path, {
    credentials: "same-origin",
    ...options,
    headers,
  });
  if (response.status === 401) {
    window.location.href = "/home/login";
    throw new Error("请先登录。");
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error || "请求失败。");
  }
  return payload;
}

function renderList(section, items) {
  const box = $(`list-${section}`);
  box.replaceChildren();
  if (!items.length) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = SECTIONS[section].empty;
    box.append(empty);
    return;
  }
  for (const item of items) {
    const card = document.createElement("article");
    card.className = "item";
    card.dataset.id = String(item.id);

    const image = document.createElement("img");
    image.src = item.image_url;
    image.alt = item[SECTIONS[section].titleField];

    const body = document.createElement("div");
    body.className = "item-body";

    const title = document.createElement("strong");
    title.textContent = item[SECTIONS[section].titleField];

    const note = document.createElement("p");
    note.className = "meta";
    note.textContent = item.description || "无说明";

    const meta = document.createElement("p");
    meta.className = "meta";
    meta.textContent = `添加人：${item.added_by} · 添加日期：${item.added_date}`;

    const actions = document.createElement("div");
    actions.className = "item-actions";

    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "ghost";
    edit.textContent = "编辑";
    edit.addEventListener("click", () => openEditor(section, item));

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "danger";
    remove.textContent = "删除";
    remove.addEventListener("click", () => deleteItem(section, item.id));

    actions.append(edit, remove);
    body.append(title, note, meta, actions);
    card.append(image, body);
    box.append(card);
  }
}

async function loadSection(section) {
  const payload = await api(`/home/api/${section}`);
  renderList(section, payload.items || []);
}

async function loadAll() {
  await Promise.all([loadSection("menus"), loadSection("entertainment")]);
}

function openEditor(section, item) {
  $("editor-section").value = section;
  $("editor-id").value = item ? String(item.id) : "";
  $("title-label").textContent = SECTIONS[section].titleLabel;
  $("editor-title").textContent = item
    ? `编辑${SECTIONS[section].titleLabel}`
    : `新增${SECTIONS[section].titleLabel}`;
  $("editor-title-input").value = item ? item[SECTIONS[section].titleField] : "";
  $("editor-description").value = item ? item.description : "";
  $("editor-image").value = "";
  $("editor-image").required = !item;
  $("editor-image-hint").textContent = item
    ? "可不更换图片。"
    : "新增时必须上传图片。";
  $("editor-error").hidden = true;
  $("editor").showModal();
}

async function deleteItem(section, id) {
  if (!window.confirm("确定删除这条记录吗？")) return;
  await api(`/home/api/${section}/${id}`, { method: "DELETE" });
  await loadSection(section);
}

$("editor-cancel").addEventListener("click", () => $("editor").close());

document.querySelectorAll("[data-open]").forEach((button) => {
  button.addEventListener("click", () => openEditor(button.dataset.open, null));
});

$("editor-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const section = $("editor-section").value;
  const id = $("editor-id").value;
  const spec = SECTIONS[section];
  const form = new FormData();
  form.set(spec.titleField, $("editor-title-input").value.trim());
  form.set("description", $("editor-description").value.trim());
  const file = $("editor-image").files[0];
  if (file) form.set("image", file);
  $("editor-error").hidden = true;
  try {
    if (id) {
      await api(`/home/api/${section}/${id}`, { method: "PUT", body: form });
    } else {
      await api(`/home/api/${section}`, { method: "POST", body: form });
    }
    $("editor").close();
    await loadSection(section);
  } catch (error) {
    $("editor-error").textContent = error.message;
    $("editor-error").hidden = false;
  }
});

$("logout-btn").addEventListener("click", async () => {
  await api("/home/api/logout", { method: "POST" });
  window.location.href = "/home/login";
});

(async function boot() {
  try {
    const me = await api("/home/api/me");
    state.csrf = me.csrf;
    state.username = me.username;
    $("current-user").textContent = me.username;
    await loadAll();
  } catch (_error) {
    window.location.href = "/home/login";
  }
})();
