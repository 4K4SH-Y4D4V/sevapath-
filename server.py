"""SevaPath HTTP server: serves the frontend and grounded civic API endpoints."""

from __future__ import annotations

import json
import mimetypes
import os
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse

from app.ai_grounding import get_ai_status, maybe_enhance_summary
from app.chat_engine import answer_chat_query
from app.data_loader import get_service_by_id, load_jurisdictions, load_services_dataset, write_client_bundle
from app.engine import recommend_services, search_services

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"


def _load_dotenv(env_path: Path = BASE_DIR / ".env") -> None:
    """Load simple KEY=VALUE lines from .env into os.environ if not already set."""
    if not env_path.exists():
        return
    for line in env_path.read_text(encoding="utf-8").splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#") or "=" not in stripped:
            continue
        key, value = stripped.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


class SevaPathHandler(BaseHTTPRequestHandler):
    """HTTP request handler for SevaPath API and static assets."""

    server_version = "SevaPath/1.0"

    def log_message(self, format: str, *args: Any) -> None:
        # Suppress noisy default stderr request logging; avoid logging user query bodies.
        pass

    def _send_cors_headers(self) -> None:
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def do_OPTIONS(self) -> None:
        self.send_response(HTTPStatus.NO_CONTENT)
        self._send_cors_headers()
        self.end_headers()

    def _send_json(self, status: int, payload: dict[str, Any]) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self._send_cors_headers()
        self.end_headers()
        self.wfile.write(body)

    def _send_static(self, file_path: Path) -> None:
        if not file_path.exists() or not file_path.is_file():
            self._send_json(HTTPStatus.NOT_FOUND, {"error": "Not found"})
            return

        # Prevent path traversal outside STATIC_DIR
        try:
            file_path.resolve().relative_to(STATIC_DIR.resolve())
        except ValueError:
            self._send_json(HTTPStatus.FORBIDDEN, {"error": "Forbidden"})
            return

        mime_type, _ = mimetypes.guess_type(str(file_path))
        if not mime_type:
            mime_type = "application/octet-stream"
        if mime_type.startswith("text/") or mime_type == "application/javascript":
            mime_type = f"{mime_type}; charset=utf-8"

        data = file_path.read_bytes()
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", mime_type)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path
        params = parse_qs(parsed.query)

        if path in {"/api/health", "/health"}:
            custom_hero = (STATIC_DIR / "assets" / "pm-modi.jpg").exists()
            self._send_json(
                HTTPStatus.OK,
                {
                    "status": "ok",
                    "app": "SevaPath",
                    "ai": get_ai_status(),
                    "isDemoData": True,
                    "hasCustomHeroPhoto": custom_hero,
                },
            )
            return

        if path in {"/api/jurisdictions", "/jurisdictions"}:
            self._send_json(HTTPStatus.OK, {"jurisdictions": load_jurisdictions()})
            return

        if path in {"/api/services", "/schemes"}:
            jurisdiction_id = params.get("jurisdiction", ["karnataka-in"])[0]
            q = params.get("q", [""])[0]
            category = params.get("category", ["all"])[0]
            verification = params.get("verification", ["all"])[0]
            life_stage = params.get("lifeStage", ["all"])[0]
            gov_level = params.get("governmentLevel", ["all"])[0]
            result = search_services(
                jurisdiction_id=jurisdiction_id,
                query=q,
                category=category,
                verification_status=verification,
                life_stage=life_stage,
                government_level=gov_level,
            )
            self._send_json(HTTPStatus.OK, result)
            return

        if path.startswith("/api/services/"):
            service_id = path[len("/api/services/") :].strip("/")
            service = get_service_by_id(service_id)
            if not service:
                self._send_json(HTTPStatus.NOT_FOUND, {"error": "Service not found"})
                return
            dataset = load_services_dataset()
            self._send_json(
                HTTPStatus.OK,
                {
                    "datasetNotice": dataset["datasetNotice"],
                    "service": service,
                },
            )
            return

        # Serve static frontend
        if path in {"/", ""}:
            self._send_static(STATIC_DIR / "index.html")
            return

        rel_path = path.lstrip("/")
        candidate = STATIC_DIR / rel_path
        if candidate.exists() and candidate.is_file():
            self._send_static(candidate)
            return

        # SPA fallback for clean client-side paths
        self._send_static(STATIC_DIR / "index.html")

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path not in {"/api/recommend", "/recommend", "/api/chat", "/chat"}:
            self._send_json(HTTPStatus.NOT_FOUND, {"error": "Endpoint not found"})
            return

        try:
            content_length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid Content-Length"})
            return

        if content_length > 64 * 1024:
            self._send_json(HTTPStatus.REQUEST_ENTITY_TOO_LARGE, {"error": "Payload too large"})
            return

        raw_body = self.rfile.read(content_length)
        try:
            payload = json.loads(raw_body.decode("utf-8") or "{}")
        except json.JSONDecodeError:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid JSON body"})
            return

        if not isinstance(payload, dict):
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "JSON object expected"})
            return

        if parsed.path in {"/api/chat", "/chat"}:
            chat_result = answer_chat_query(payload)
            self._send_json(HTTPStatus.OK, chat_result)
            return

        result = recommend_services(payload)

        # Optional server-side grounded AI summary (only if API key configured and no PII was detected)
        if (
            result.get("status") == "matched"
            and not result.get("privacyWarning")
            and get_ai_status()["configured"]
        ):
            ai_summary = maybe_enhance_summary(
                result.get("sanitizedQuery", ""),
                result.get("recommendations", []),
                language=payload.get("language", "en"),
            )
            if ai_summary:
                result["aiSummary"] = ai_summary
                result["mode"] = ai_summary["provider"]

        self._send_json(HTTPStatus.OK, result)


def create_server(host: str = "127.0.0.1", port: int = 8080) -> ThreadingHTTPServer:
    return ThreadingHTTPServer((host, port), SevaPathHandler)


def main() -> None:
    _load_dotenv()
    write_client_bundle()
    host = os.environ.get("SEVAPATH_HOST", "127.0.0.1")
    port = int(os.environ.get("SEVAPATH_PORT", "8080"))
    server = create_server(host=host, port=port)
    print(f"SevaPath running at http://{host}:{port} (mode: {get_ai_status()['provider']})")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down SevaPath...")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
