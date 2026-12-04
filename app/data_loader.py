"""Load and validate SevaPath jurisdiction and service datasets."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

DATA_DIR = Path(__file__).resolve().parent.parent / "data"


def load_jurisdictions(data_dir: Path = DATA_DIR) -> list[dict[str, Any]]:
    path = data_dir / "jurisdictions.json"
    with path.open("r", encoding="utf-8") as fh:
        payload = json.load(fh)
    return payload.get("jurisdictions", [])


def load_services_dataset(data_dir: Path = DATA_DIR) -> dict[str, Any]:
    services: list[dict[str, Any]] = []
    notices: list[dict[str, Any]] = []

    for filename in ("services.json", "central_services.json"):
        path = data_dir / filename
        if not path.exists():
            continue
        with path.open("r", encoding="utf-8") as fh:
            payload = json.load(fh)
        if payload.get("datasetNotice"):
            notices.append(payload["datasetNotice"])
        services.extend(payload.get("services", []))

    return {
        "datasetNotice": notices[0] if notices else {"isDemoData": True},
        "services": services,
    }


def get_service_by_id(service_id: str, data_dir: Path = DATA_DIR) -> dict[str, Any] | None:
    dataset = load_services_dataset(data_dir)
    for service in dataset["services"]:
        if service.get("id") == service_id:
            return service
    return None
