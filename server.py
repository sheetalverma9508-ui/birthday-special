"""Production & Local Studio Server for Wish For My Love.

Enforces:
1. Server-side date gate in Asia/Kolkata (IST) before December 25, 2026.
2. Server-side secret code verification using BIRTHDAY_SECRET_CODE env var.
3. Protected delivery of surprise HTML, data, scripts, and MP4 video (with HTTP Range 206 support for mobile).
4. Local-only Creator Studio endpoints for customizing content and uploading the MP4 birthday video.
"""

from datetime import datetime, timedelta, timezone
import hashlib
import hmac
from http.cookies import SimpleCookie
import http.server
import json
import mimetypes
import os
import pathlib
import re
import secrets
import socketserver
import sys
import time
from urllib.parse import parse_qs, unquote, urlparse

try:
    from zoneinfo import ZoneInfo

    IST_TZ = ZoneInfo("Asia/Kolkata")
except Exception:
    IST_TZ = timezone(timedelta(hours=5, minutes=30), "IST")

ROOT = pathlib.Path(__file__).resolve().parent
PROTECTED_DIR = ROOT / "api" / "_protected"
PROTECTED_JS_DIR = PROTECTED_DIR / "js"
PROTECTED_DATA_DIR = PROTECTED_DIR / "data"
PROTECTED_MEDIA_DIR = PROTECTED_DIR / "media"
SURPRISE_BODY_PATH = PROTECTED_DIR / "surprise-body.html"
SURPRISE_DATA_PATH = PROTECTED_DATA_DIR / "surprise-content.json"
DEFAULT_VIDEO_NAME = "birthday-video.mp4"

DEFAULT_UNLOCK_AT_IST = "2026-12-25T00:00:00+05:30"
MAX_VIDEO_BYTES = 250 * 1024 * 1024  # 250 MB
VERCEL_RANGE_CAP_BYTES = 1536 * 1024  # 1.5 MB per range chunk for Vercel 4.5MB limit

mimetypes.add_type("video/mp4", ".mp4")
mimetypes.add_type("audio/mpeg", ".mp3")
mimetypes.add_type("audio/mp4", ".m4a")
mimetypes.add_type("audio/webm", ".webm")


def get_expected_secret_code() -> str:
    env_code = os.environ.get("BIRTHDAY_SECRET_CODE", "").strip()
    if env_code:
        return env_code
    # Local development fallback when env var is not configured
    return "2512"


def get_unlock_datetime() -> datetime:
    raw = os.environ.get("UNLOCK_AT_IST", DEFAULT_UNLOCK_AT_IST).strip()
    dt = datetime.fromisoformat(raw)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=IST_TZ)
    return dt.astimezone(IST_TZ)


def get_session_secret() -> bytes:
    val = os.environ.get("SESSION_SECRET", "").strip()
    if not val:
        # Deterministic across stateless serverless containers when SESSION_SECRET isn't explicitly set
        seed = f"{get_expected_secret_code()}:{get_unlock_datetime().isoformat()}:wish-for-my-love-v1"
        val = hashlib.sha256(seed.encode("utf-8")).hexdigest()
    return val.encode("utf-8")


def get_now_ist() -> datetime:
    return datetime.now(IST_TZ)


def is_date_unlocked() -> bool:
    return get_now_ist() >= get_unlock_datetime()


def sign_token(payload: dict) -> str:
    body = json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
    import base64

    b64 = base64.urlsafe_b64encode(body).decode("ascii").rstrip("=")
    sig = hmac.new(get_session_secret(), b64.encode("ascii"), hashlib.sha256).hexdigest()
    return f"{b64}.{sig}"


def verify_token(token: str) -> dict | None:
    if not token or "." not in token:
        return None
    try:
        import base64

        b64, sig = token.split(".", 1)
        expected_sig = hmac.new(get_session_secret(), b64.encode("ascii"), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected_sig):
            return None
        padded = b64 + "=" * (-len(b64) % 4)
        payload = json.loads(base64.urlsafe_b64decode(padded.encode("ascii")).decode("utf-8"))
        if payload.get("exp", 0) < time.time():
            return None
        return payload
    except Exception:
        return None


def safe_filename(name: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "-", name or "").strip(".-")
    return cleaned or "file.bin"


def ensure_dirs():
    PROTECTED_DIR.mkdir(parents=True, exist_ok=True)
    PROTECTED_JS_DIR.mkdir(parents=True, exist_ok=True)
    PROTECTED_DATA_DIR.mkdir(parents=True, exist_ok=True)
    PROTECTED_MEDIA_DIR.mkdir(parents=True, exist_ok=True)


def get_video_info() -> dict:
    video_path = PROTECTED_MEDIA_DIR / DEFAULT_VIDEO_NAME
    if video_path.exists() and video_path.is_file():
        return {
            "exists": True,
            "filename": DEFAULT_VIDEO_NAME,
            "url": f"/api/media/{DEFAULT_VIDEO_NAME}",
            "sizeBytes": video_path.stat().st_size,
        }
    return {"exists": False, "filename": DEFAULT_VIDEO_NAME, "url": "", "sizeBytes": 0}


def load_saved_surprise_data() -> dict | None:
    if SURPRISE_DATA_PATH.exists():
        try:
            return json.loads(SURPRISE_DATA_PATH.read_text(encoding="utf-8"))
        except Exception:
            return None
    return None


class LoveSurpriseHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, format, *args):
        sys.stderr.write(f"[server] {self.address_string()} - {format % args}\n")

    def _get_cookies(self) -> SimpleCookie:
        cookie = SimpleCookie()
        raw = self.headers.get("Cookie", "")
        if raw:
            cookie.load(raw)
        return cookie

    def _is_https(self) -> bool:
        return (
            self.headers.get("X-Forwarded-Proto", "").lower() == "https"
            or bool(os.environ.get("VERCEL"))
        )

    def _is_localhost(self) -> bool:
        if os.environ.get("RENDER", "").lower() == "true" or os.environ.get("VERCEL"):
            return False
        client_ip = self.client_address[0] if self.client_address else ""
        host = (self.headers.get("Host") or "").split(":")[0].lower()
        return client_ip in ("127.0.0.1", "::1") and host in ("localhost", "127.0.0.1")

    def _is_creator_available(self) -> bool:
        if self._is_localhost():
            return True
        return bool(os.environ.get("CREATOR_ACCESS_KEY", "").strip())

    def _is_creator_authorized(self) -> bool:
        cookies = self._get_cookies()
        if "love_creator" in cookies:
            payload = verify_token(cookies["love_creator"].value)
            if payload and payload.get("creator") is True:
                if self._is_localhost() or os.environ.get("CREATOR_ACCESS_KEY", "").strip():
                    return True
        if self._is_localhost() and self.headers.get("X-Creator-Local") == "1":
            return True
        key = os.environ.get("CREATOR_ACCESS_KEY", "").strip()
        if key:
            hdr = self.headers.get("X-Creator-Key", "").strip()
            if hdr and hmac.compare_digest(hdr, key):
                return True
        return False

    def _is_unlocked(self) -> bool:
        if not is_date_unlocked():
            return False
        cookies = self._get_cookies()
        if "love_unlock" not in cookies:
            return False
        payload = verify_token(cookies["love_unlock"].value)
        return bool(payload and payload.get("unlocked") is True)

    def _can_access_protected(self) -> bool:
        return self._is_unlocked() or self._is_creator_authorized()

    def _send_json(self, status: int, payload: dict, extra_headers: list[tuple[str, str]] | None = None):
        raw = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Robots-Tag", "noindex, nofollow")
        if extra_headers:
            for k, v in extra_headers:
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(raw)

    def _send_bytes(self, status: int, data: bytes, content_type: str, cache_control: str = "no-store"):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", cache_control)
        self.send_header("X-Robots-Tag", "noindex, nofollow")
        self.end_headers()
        self.wfile.write(data)

    def _serve_range_file(self, file_path: pathlib.Path):
        if not file_path.exists() or not file_path.is_file():
            self._send_json(404, {"ok": False, "error": "Media not found"})
            return

        total_size = file_path.stat().st_size
        mime_type, _ = mimetypes.guess_type(str(file_path))
        content_type = mime_type or "application/octet-stream"

        range_header = self.headers.get("Range")
        start = 0
        end = total_size - 1
        status = 200

        if range_header and range_header.startswith("bytes="):
            spec = range_header.replace("bytes=", "", 1).split(",")[0].strip()
            if "-" in spec:
                s_part, e_part = spec.split("-", 1)
                if s_part:
                    start = int(s_part)
                    end = int(e_part) if e_part else total_size - 1
                elif e_part:
                    suffix = int(e_part)
                    start = max(0, total_size - suffix)
                    end = total_size - 1

                if start < 0 or start >= total_size or end < start:
                    self.send_response(416)
                    self.send_header("Content-Range", f"bytes */{total_size}")
                    self.end_headers()
                    return
                end = min(end, total_size - 1)
                if os.environ.get("VERCEL"):
                    end = min(end, start + VERCEL_RANGE_CAP_BYTES - 1)
                status = 206
        elif os.environ.get("VERCEL") and total_size > VERCEL_RANGE_CAP_BYTES:
            end = VERCEL_RANGE_CAP_BYTES - 1
            status = 206

        length = end - start + 1
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(length))
        self.send_header("Cache-Control", "private, no-store")
        self.send_header("X-Robots-Tag", "noindex, nofollow")
        if status == 206:
            self.send_header("Content-Range", f"bytes {start}-{end}/{total_size}")
        self.end_headers()

        if self.command == "HEAD":
            return

        chunk_size = 64 * 1024
        with file_path.open("rb") as f:
            f.seek(start)
            remaining = length
            while remaining > 0:
                chunk = f.read(min(chunk_size, remaining))
                if not chunk:
                    break
                try:
                    self.wfile.write(chunk)
                except BrokenPipeError:
                    break
                remaining -= len(chunk)

    def _read_json_body(self) -> dict:
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length) if length > 0 else b"{}"
        return json.loads(raw.decode("utf-8"))

    def _get_clean_path(self) -> str:
        parsed = urlparse(self.path)
        qs = parse_qs(parsed.query)
        if "__route" in qs and qs["__route"]:
            return qs["__route"][0].split("?", 1)[0]
        return parsed.path

    def do_HEAD(self):
        clean_path = self._get_clean_path()
        if clean_path.startswith("/api/media/"):
            if not self._can_access_protected():
                self.send_response(403)
                self.end_headers()
                return
            filename = safe_filename(unquote(clean_path[len("/api/media/") :]))
            self._serve_range_file(PROTECTED_MEDIA_DIR / filename)
            return
        super().do_HEAD()

    def do_GET(self):
        clean_path = self._get_clean_path()

        # Block direct static reads of protected/private directories
        blocked_prefixes = (
            "/api/_protected",
            "/protected",
            "/data",
            "/media",
            "/server.py",
            "/studio_server.py",
            "/build.py",
            "/render.yaml",
            "/vercel.json",
        )
        if any(clean_path == p or clean_path.startswith(p + "/") for p in blocked_prefixes):
            self._send_json(403, {"ok": False, "error": "Forbidden"})
            return

        if clean_path == "/api/health":
            self._send_json(200, {"ok": True, "mode": "production-python"})
            return

        if clean_path == "/api/status":
            now_ist = get_now_ist()
            unlock_ist = get_unlock_datetime()
            date_ok = now_ist >= unlock_ist
            creator_on = self._is_creator_authorized()

            if creator_on:
                phase = "unlocked"
            elif not date_ok:
                phase = "countdown"
            elif self._is_unlocked():
                phase = "unlocked"
            else:
                phase = "locked"

            remaining_ms = max(0, int((unlock_ist.timestamp() - now_ist.timestamp()) * 1000))
            self._send_json(
                200,
                {
                    "ok": True,
                    "phase": phase,
                    "timezone": "Asia/Kolkata",
                    "serverNowMs": int(now_ist.timestamp() * 1000),
                    "unlockAtMs": int(unlock_ist.timestamp() * 1000),
                    "unlockAtIso": unlock_ist.isoformat(),
                    "remainingMs": remaining_ms,
                    "creatorAvailable": self._is_localhost(),
                    "creatorKeyConfigured": bool(os.environ.get("CREATOR_ACCESS_KEY", "").strip()),
                    "creatorActive": creator_on,
                },
            )
            return

        if clean_path == "/api/surprise-bundle":
            if not self._can_access_protected():
                self._send_json(403, {"ok": False, "error": "Birthday surprise is locked."})
                return
            body_html = SURPRISE_BODY_PATH.read_text(encoding="utf-8") if SURPRISE_BODY_PATH.exists() else ""
            saved_data = load_saved_surprise_data()
            self._send_json(
                200,
                {
                    "ok": True,
                    "html": body_html,
                    "savedData": saved_data,
                    "video": get_video_info(),
                    "creatorActive": self._is_creator_authorized(),
                    "creatorCanEdit": self._is_localhost() and self._is_creator_authorized(),
                },
            )
            return

        if clean_path.startswith("/api/protected-js/"):
            if not self._can_access_protected():
                self._send_json(403, {"ok": False, "error": "Forbidden"})
                return
            fname = safe_filename(unquote(clean_path[len("/api/protected-js/") :]))
            target = (PROTECTED_JS_DIR / fname).resolve()
            if target.parent != PROTECTED_JS_DIR.resolve() or not target.exists():
                self._send_json(404, {"ok": False, "error": "Script not found"})
                return
            self._send_bytes(200, target.read_bytes(), "application/javascript; charset=utf-8")
            return

        if clean_path.startswith("/api/media/"):
            if not self._can_access_protected():
                self._send_json(403, {"ok": False, "error": "Birthday media is locked."})
                return
            filename = safe_filename(unquote(clean_path[len("/api/media/") :]))
            target = (PROTECTED_MEDIA_DIR / filename).resolve()
            if target.parent != PROTECTED_MEDIA_DIR.resolve():
                self._send_json(403, {"ok": False, "error": "Forbidden"})
                return
            self._serve_range_file(target)
            return

        # Serve public shell assets (index.html, css/*, js/effects.js, js/gate.js, robots.txt)
        super().do_GET()

    def do_POST(self):
        clean_path = self._get_clean_path()

        if clean_path == "/api/unlock":
            if not is_date_unlocked():
                self._send_json(
                    403,
                    {
                        "ok": False,
                        "code": "TOO_EARLY",
                        "message": "Something special is waiting for you ❤️ Please wait until December 25, 2026!",
                    },
                )
                return

            try:
                data = self._read_json_body()
            except Exception:
                self._send_json(400, {"ok": False, "message": "Invalid request"})
                return

            entered = str(data.get("secretCode", "")).strip()
            expected = get_expected_secret_code()
            if not entered or not hmac.compare_digest(entered, expected):
                self._send_json(
                    401,
                    {
                        "ok": False,
                        "code": "WRONG_CODE",
                        "message": "Oops, that's not quite our secret code, my love! Try again ❤️",
                    },
                )
                return

            now_ts = int(time.time())
            token = sign_token({"unlocked": True, "iat": now_ts, "exp": now_ts + 30 * 86400})
            cookie_flags = "HttpOnly; Path=/; SameSite=Lax; Max-Age=2592000"
            if self._is_https():
                cookie_flags += "; Secure"
            self._send_json(
                200,
                {"ok": True},
                extra_headers=[("Set-Cookie", f"love_unlock={token}; {cookie_flags}")],
            )
            return

        if clean_path == "/api/creator/enter":
            if not self._is_localhost():
                key = os.environ.get("CREATOR_ACCESS_KEY", "").strip()
                try:
                    body = self._read_json_body()
                except Exception:
                    body = {}
                if not key or not hmac.compare_digest(str(body.get("key", "")).strip(), key):
                    self._send_json(403, {"ok": False, "error": "Invalid creator key."})
                    return
            now_ts = int(time.time())
            ctoken = sign_token({"creator": True, "iat": now_ts, "exp": now_ts + 7 * 86400})
            cookie_flags = "HttpOnly; Path=/; SameSite=Lax; Max-Age=604800"
            if self._is_https():
                cookie_flags += "; Secure"
            self._send_json(
                200,
                {"ok": True},
                extra_headers=[("Set-Cookie", f"love_creator={ctoken}; {cookie_flags}")],
            )
            return

        if clean_path == "/api/creator/exit":
            self._send_json(
                200,
                {"ok": True},
                extra_headers=[
                    ("Set-Cookie", "love_creator=; HttpOnly; Path=/; Max-Age=0"),
                    ("Set-Cookie", "love_unlock=; HttpOnly; Path=/; Max-Age=0"),
                ],
            )
            return

        if clean_path == "/api/creator/save":
            if not self._is_creator_authorized():
                self._send_json(403, {"ok": False, "error": "Creator authorization required"})
                return
            try:
                data = self._read_json_body()
                state_obj = data.get("state")
                if not isinstance(state_obj, dict):
                    self._send_json(400, {"ok": False, "error": "Missing state object"})
                    return
                SURPRISE_DATA_PATH.write_text(json.dumps(state_obj, indent=2), encoding="utf-8")
                self._send_json(200, {"ok": True, "savedPath": str(SURPRISE_DATA_PATH)})
            except Exception as exc:
                self._send_json(500, {"ok": False, "error": str(exc)})
            return

        if clean_path == "/api/creator/video":
            if not self._is_creator_authorized():
                self._send_json(403, {"ok": False, "error": "Creator authorization required"})
                return
            length = int(self.headers.get("Content-Length", "0"))
            if length <= 0 or length > MAX_VIDEO_BYTES:
                self._send_json(400, {"ok": False, "error": "Video file must be between 1 byte and 250 MB."})
                return
            orig_name = self.headers.get("X-Filename", DEFAULT_VIDEO_NAME)
            if not orig_name.lower().endswith(".mp4"):
                self._send_json(400, {"ok": False, "error": "Please upload an MP4 (.mp4) video file."})
                return
            target = PROTECTED_MEDIA_DIR / DEFAULT_VIDEO_NAME
            remaining = length
            with target.open("wb") as f:
                while remaining > 0:
                    chunk = self.rfile.read(min(64 * 1024, remaining))
                    if not chunk:
                        break
                    f.write(chunk)
                    remaining -= len(chunk)
            self._send_json(200, {"ok": True, "video": get_video_info()})
            return

        self._send_json(404, {"ok": False, "error": "Not found"})


class ReusableThreadingServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    allow_reuse_address = True
    daemon_threads = True


def main():
    ensure_dirs()
    port = int(os.environ.get("PORT", sys.argv[1] if len(sys.argv) > 1 else "8080"))
    bind_host = "0.0.0.0" if os.environ.get("PORT") or os.environ.get("RENDER") else "127.0.0.1"
    if not os.environ.get("BIRTHDAY_SECRET_CODE", "").strip():
        sys.stderr.write(
            "[WARNING] BIRTHDAY_SECRET_CODE environment variable is not set. "
            "Using local fallback code '2512'. Set BIRTHDAY_SECRET_CODE on Render!\n"
        )
    server = ReusableThreadingServer((bind_host, port), LoveSurpriseHandler)
    print(f"Wish For My Love server running at http://{bind_host}:{port} (IST unlock: {get_unlock_datetime().isoformat()})")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
