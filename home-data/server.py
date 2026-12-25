#!/usr/bin/env python3
"""家庭数据管理。默认只监听 127.0.0.1，页面、登录和接口都挂在 /home。"""

from __future__ import annotations

import hashlib
import hmac
import os
import re
import secrets
import sqlite3
import threading
from datetime import datetime, timezone
from functools import wraps
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

from flask import (
    Flask,
    jsonify,
    make_response,
    redirect,
    request,
    send_from_directory,
)
from werkzeug.exceptions import RequestEntityTooLarge
from werkzeug.middleware.proxy_fix import ProxyFix
from werkzeug.utils import secure_filename

ROOT = Path(__file__).resolve().parent
WEB_DIR = ROOT / "web"
DATA_DIR = Path(os.environ.get("HOME_DATA_DIR", str(ROOT / "data"))).resolve()
UPLOAD_DIR = DATA_DIR / "uploads"
DB_PATH = DATA_DIR / "home.db"
SECRET_PATH = DATA_DIR / "secret.key"

BASE_PATH = "/home"
SESSION_COOKIE = "home_session"
CSRF_COOKIE = "home_csrf"
SESSION_DAYS = 14
MAX_IMAGE_BYTES = 5 * 1024 * 1024
MAX_TITLE = 80
MAX_NOTE = 2000
PBKDF2_ROUNDS = 200_000
SHANGHAI = ZoneInfo("Asia/Shanghai")

SECTIONS = {
    "menus": {
        "table": "menus",
        "title_field": "menu",
        "title_label": "菜单",
    },
    "entertainment": {
        "table": "entertainment",
        "title_field": "project",
        "title_label": "项目",
    },
}

IMAGE_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
}

USERNAME_RE = re.compile(r"^[\w.\-\u4e00-\u9fff]{1,40}$")

app = Flask(__name__, static_folder=None)
app.config["MAX_CONTENT_LENGTH"] = MAX_IMAGE_BYTES + 256 * 1024
app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)

_db_lock = threading.Lock()
_login_hits: dict[str, list[float]] = {}


def utc_now() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def shanghai_date() -> str:
    return datetime.now(SHANGHAI).date().isoformat()


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode = WAL")
    return conn


def init_storage() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    if not SECRET_PATH.exists():
        SECRET_PATH.write_text(secrets.token_hex(32), encoding="utf-8")
        os.chmod(SECRET_PATH, 0o600)
    app.secret_key = SECRET_PATH.read_text(encoding="utf-8").strip()
    with connect() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                csrf_token TEXT NOT NULL,
                expires_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id)
            );
            CREATE TABLE IF NOT EXISTS menus (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                menu TEXT NOT NULL,
                image_name TEXT NOT NULL,
                description TEXT NOT NULL,
                added_by TEXT NOT NULL,
                added_date TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS entertainment (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                project TEXT NOT NULL,
                image_name TEXT NOT NULL,
                description TEXT NOT NULL,
                added_by TEXT NOT NULL,
                added_date TEXT NOT NULL
            );
            """
        )
    seed_admin()


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, PBKDF2_ROUNDS)
    return f"pbkdf2_sha256${PBKDF2_ROUNDS}${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        scheme, rounds_text, salt_hex, digest_hex = stored.split("$", 3)
        if scheme != "pbkdf2_sha256":
            return False
        rounds = int(rounds_text)
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(digest_hex)
    except (ValueError, TypeError):
        return False
    actual = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, rounds)
    return hmac.compare_digest(actual, expected)


def seed_admin() -> None:
    with connect() as conn:
        count = conn.execute("SELECT COUNT(*) AS n FROM users").fetchone()["n"]
        if count:
            return
        username = (os.environ.get("HOME_ADMIN_USER") or "").strip()
        password = os.environ.get("HOME_ADMIN_PASSWORD") or ""
        if not username or not password:
            print(
                "尚未创建管理员。请设置环境变量 HOME_ADMIN_USER 和 HOME_ADMIN_PASSWORD 后重新启动。",
                flush=True,
            )
            return
        if not USERNAME_RE.match(username):
            print("HOME_ADMIN_USER 格式无效，未创建管理员。", flush=True)
            return
        conn.execute(
            "INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?)",
            (username, hash_password(password), utc_now()),
        )
        print(f"已创建首个管理员账号：{username}", flush=True)


def cookie_secure() -> bool:
    if os.environ.get("HOME_COOKIE_SECURE") == "1":
        return True
    return request.is_secure


def set_auth_cookies(response, session_token: str, csrf_token: str):
    max_age = SESSION_DAYS * 24 * 3600
    common = {
        "max_age": max_age,
        "path": BASE_PATH,
        "secure": cookie_secure(),
        "samesite": "Lax",
    }
    response.set_cookie(SESSION_COOKIE, session_token, httponly=True, **common)
    response.set_cookie(CSRF_COOKIE, csrf_token, httponly=False, **common)
    return response


def clear_auth_cookies(response):
    response.delete_cookie(SESSION_COOKIE, path=BASE_PATH)
    response.delete_cookie(CSRF_COOKIE, path=BASE_PATH)
    return response


def current_session() -> sqlite3.Row | None:
    token = request.cookies.get(SESSION_COOKIE)
    if not token:
        return None
    with connect() as conn:
        row = conn.execute(
            """
            SELECT sessions.token, sessions.csrf_token, sessions.expires_at,
                   users.id AS user_id, users.username
            FROM sessions
            JOIN users ON users.id = sessions.user_id
            WHERE sessions.token = ?
            """,
            (token,),
        ).fetchone()
        if row is None:
            return None
        if row["expires_at"] <= utc_now():
            conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
            return None
        return row


def login_required(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        session = current_session()
        if session is None:
            if request.path.startswith(f"{BASE_PATH}/api/") or request.path.startswith(
                f"{BASE_PATH}/uploads/"
            ):
                return jsonify({"error": "请先登录。"}), 401
            return redirect(f"{BASE_PATH}/login")
        request.home_session = session  # type: ignore[attr-defined]
        return view(*args, **kwargs)

    return wrapped


def csrf_ok(session: sqlite3.Row) -> bool:
    header = request.headers.get("X-CSRF-Token", "")
    cookie = request.cookies.get(CSRF_COOKIE, "")
    expected = session["csrf_token"]
    return bool(header) and hmac.compare_digest(header, expected) and hmac.compare_digest(
        cookie, expected
    )


def require_csrf(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        session = getattr(request, "home_session", None)
        if session is None or not csrf_ok(session):
            return jsonify({"error": "请求校验失败，请刷新后重试。"}), 403
        return view(*args, **kwargs)

    return wrapped


def client_ip() -> str:
    return request.headers.get("X-Forwarded-For", request.remote_addr or "unknown").split(",")[0].strip()


def allow_login(ip: str) -> bool:
    now = datetime.now(timezone.utc).timestamp()
    recent = [stamp for stamp in _login_hits.get(ip, []) if now - stamp < 60]
    if len(recent) >= 8:
        _login_hits[ip] = recent
        return False
    recent.append(now)
    _login_hits[ip] = recent
    return True


def sniff_image(data: bytes) -> str | None:
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data.startswith(b"GIF87a") or data.startswith(b"GIF89a"):
        return "image/gif"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


def save_image(file_storage) -> tuple[str | None, str | None]:
    if file_storage is None or not file_storage.filename:
        return None, "请上传图片。"
    raw = file_storage.read(MAX_IMAGE_BYTES + 1)
    if not raw:
        return None, "请上传图片。"
    if len(raw) > MAX_IMAGE_BYTES:
        return None, "图片不能超过 5MB。"
    mime = sniff_image(raw)
    if mime is None:
        return None, "仅支持 JPG、PNG、WEBP 或 GIF 图片。"
    ext = IMAGE_TYPES[mime]
    name = f"{secrets.token_hex(16)}{ext}"
    (UPLOAD_DIR / name).write_bytes(raw)
    return name, None


def delete_image(name: str | None) -> None:
    if not name:
        return
    safe = secure_filename(name)
    if safe != name or "/" in name or "\\" in name:
        return
    path = (UPLOAD_DIR / safe).resolve()
    if path.parent != UPLOAD_DIR.resolve():
        return
    if path.is_file():
        path.unlink()


def clean_text(value: Any, limit: int) -> str:
    text = "" if value is None else str(value).strip()
    return text[:limit]


def item_payload(section: str, row: sqlite3.Row) -> dict[str, Any]:
    title_field = SECTIONS[section]["title_field"]
    return {
        "id": row["id"],
        title_field: row[title_field],
        "description": row["description"],
        "added_by": row["added_by"],
        "added_date": row["added_date"],
        "image_url": f"{BASE_PATH}/uploads/{row['image_name']}",
    }


def section_or_404(section: str):
    if section not in SECTIONS:
        return jsonify({"error": "未找到该栏目。"}), 404
    return None


@app.errorhandler(RequestEntityTooLarge)
def too_large(_error):
    return jsonify({"error": "图片不能超过 5MB。"}), 413


@app.get("/")
def root_redirect():
    return redirect(f"{BASE_PATH}/")


@app.get(BASE_PATH)
def home_redirect():
    return redirect(f"{BASE_PATH}/")


@app.get(f"{BASE_PATH}/")
def home_index():
    session = current_session()
    if session is None:
        return redirect(f"{BASE_PATH}/login")
    return send_from_directory(WEB_DIR, "index.html")


@app.get(f"{BASE_PATH}/login")
def login_page():
    if current_session() is not None:
        return redirect(f"{BASE_PATH}/")
    return send_from_directory(WEB_DIR, "login.html")


@app.get(f"{BASE_PATH}/assets/<path:filename>")
def assets(filename: str):
    return send_from_directory(WEB_DIR, filename)


@app.get(f"{BASE_PATH}/api/health")
def health():
    with connect() as conn:
        users = conn.execute("SELECT COUNT(*) AS n FROM users").fetchone()["n"]
    return jsonify({"ok": True, "users": users})


@app.post(f"{BASE_PATH}/api/login")
def login():
    if not allow_login(client_ip()):
        return jsonify({"error": "登录过于频繁，请稍后再试。"}), 429
    payload = request.get_json(silent=True) or {}
    username = clean_text(payload.get("username"), 40)
    password = "" if payload.get("password") is None else str(payload.get("password"))
    if not username or not password:
        return jsonify({"error": "请输入用户名和密码。"}), 400
    with _db_lock:
        with connect() as conn:
            user_count = conn.execute("SELECT COUNT(*) AS n FROM users").fetchone()["n"]
            if user_count == 0:
                return jsonify(
                    {
                        "error": "尚未创建管理员。请设置 HOME_ADMIN_USER 和 HOME_ADMIN_PASSWORD 后重新启动。"
                    }
                ), 503
            user = conn.execute(
                "SELECT id, username, password_hash FROM users WHERE username = ?",
                (username,),
            ).fetchone()
            if user is None or not verify_password(password, user["password_hash"]):
                return jsonify({"error": "用户名或密码不正确。"}), 401
            token = secrets.token_urlsafe(32)
            csrf = secrets.token_urlsafe(32)
            expires = datetime.fromtimestamp(
                datetime.now(timezone.utc).timestamp() + SESSION_DAYS * 24 * 3600,
                tz=timezone.utc,
            ).replace(microsecond=0).isoformat()
            conn.execute(
                "INSERT INTO sessions (token, user_id, csrf_token, expires_at) VALUES (?, ?, ?, ?)",
                (token, user["id"], csrf, expires),
            )
    response = make_response(jsonify({"ok": True, "username": user["username"], "csrf": csrf}))
    return set_auth_cookies(response, token, csrf)


@app.post(f"{BASE_PATH}/api/logout")
@login_required
@require_csrf
def logout():
    session = request.home_session  # type: ignore[attr-defined]
    with connect() as conn:
        conn.execute("DELETE FROM sessions WHERE token = ?", (session["token"],))
    response = make_response(jsonify({"ok": True}))
    return clear_auth_cookies(response)


@app.get(f"{BASE_PATH}/api/me")
@login_required
def me():
    session = request.home_session  # type: ignore[attr-defined]
    return jsonify({"username": session["username"], "csrf": session["csrf_token"]})


@app.get(f"{BASE_PATH}/api/<section>")
@login_required
def list_items(section: str):
    missing = section_or_404(section)
    if missing:
        return missing
    table = SECTIONS[section]["table"]
    with connect() as conn:
        rows = conn.execute(f"SELECT * FROM {table} ORDER BY id DESC").fetchall()
    return jsonify({"items": [item_payload(section, row) for row in rows]})


@app.post(f"{BASE_PATH}/api/<section>")
@login_required
@require_csrf
def create_item(section: str):
    missing = section_or_404(section)
    if missing:
        return missing
    spec = SECTIONS[section]
    title = clean_text(request.form.get(spec["title_field"]), MAX_TITLE)
    description = clean_text(request.form.get("description"), MAX_NOTE)
    if not title:
        return jsonify({"error": f"请填写{spec['title_label']}。"}), 400
    image_name, error = save_image(request.files.get("image"))
    if error:
        return jsonify({"error": error}), 400
    session = request.home_session  # type: ignore[attr-defined]
    added_by = session["username"]
    added_date = shanghai_date()
    table = spec["table"]
    title_field = spec["title_field"]
    with _db_lock:
        with connect() as conn:
            cursor = conn.execute(
                f"""
                INSERT INTO {table} ({title_field}, image_name, description, added_by, added_date)
                VALUES (?, ?, ?, ?, ?)
                """,
                (title, image_name, description, added_by, added_date),
            )
            item_id = cursor.lastrowid
            row = conn.execute(f"SELECT * FROM {table} WHERE id = ?", (item_id,)).fetchone()
    return jsonify({"item": item_payload(section, row)}), 201


@app.put(f"{BASE_PATH}/api/<section>/<int:item_id>")
@login_required
@require_csrf
def update_item(section: str, item_id: int):
    missing = section_or_404(section)
    if missing:
        return missing
    spec = SECTIONS[section]
    table = spec["table"]
    title_field = spec["title_field"]
    title = clean_text(request.form.get(title_field), MAX_TITLE)
    description = clean_text(request.form.get("description"), MAX_NOTE)
    if not title:
        return jsonify({"error": f"请填写{spec['title_label']}。"}), 400
    with connect() as conn:
        existing = conn.execute(f"SELECT * FROM {table} WHERE id = ?", (item_id,)).fetchone()
    if existing is None:
        return jsonify({"error": "未找到这条记录。"}), 404
    image_name = existing["image_name"]
    uploaded = request.files.get("image")
    if uploaded is not None and uploaded.filename:
        new_name, error = save_image(uploaded)
        if error:
            return jsonify({"error": error}), 400
        image_name = new_name
    with _db_lock:
        with connect() as conn:
            conn.execute(
                f"""
                UPDATE {table}
                SET {title_field} = ?, image_name = ?, description = ?
                WHERE id = ?
                """,
                (title, image_name, description, item_id),
            )
            row = conn.execute(f"SELECT * FROM {table} WHERE id = ?", (item_id,)).fetchone()
    if image_name != existing["image_name"]:
        delete_image(existing["image_name"])
    return jsonify({"item": item_payload(section, row)})


@app.delete(f"{BASE_PATH}/api/<section>/<int:item_id>")
@login_required
@require_csrf
def delete_item(section: str, item_id: int):
    missing = section_or_404(section)
    if missing:
        return missing
    table = SECTIONS[section]["table"]
    with _db_lock:
        with connect() as conn:
            existing = conn.execute(f"SELECT * FROM {table} WHERE id = ?", (item_id,)).fetchone()
            if existing is None:
                return jsonify({"error": "未找到这条记录。"}), 404
            conn.execute(f"DELETE FROM {table} WHERE id = ?", (item_id,))
    delete_image(existing["image_name"])
    return jsonify({"ok": True})


@app.get(f"{BASE_PATH}/uploads/<name>")
@login_required
def uploaded_image(name: str):
    safe = secure_filename(name)
    if safe != name:
        return jsonify({"error": "未找到图片。"}), 404
    path = (UPLOAD_DIR / safe).resolve()
    if path.parent != UPLOAD_DIR.resolve() or not path.is_file():
        return jsonify({"error": "未找到图片。"}), 404
    return send_from_directory(UPLOAD_DIR, safe)


def main() -> None:
    init_storage()
    host = os.environ.get("HOST", "127.0.0.1")
    port = int(os.environ.get("PORT", "4790"))
    print(f"家庭数据管理 http://{host}:{port}{BASE_PATH}/", flush=True)
    app.run(host=host, port=port, debug=False, threaded=True)


if __name__ == "__main__":
    main()
else:
    init_storage()
