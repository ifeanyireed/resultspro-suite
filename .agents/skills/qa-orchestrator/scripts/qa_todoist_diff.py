#!/usr/bin/env python3
"""Deterministic parser and Antigravity hook handler for syncing docs/release/ to Todoist."""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

PROJECT_NAME = "ReedBreedCC"
SECTIONS = [
    "QA: Release Phases",
    "QA: Bugs",
    "QA: Frontend Tests",
    "QA: Module Test Matrix",
]
TRACKED_FILES = (
    "docs/release/RELEASE_STATUS.md",
    "docs/release/BUG_REGISTER.md",
    "docs/release/FRONTEND_TEST_REPORT.md",
    "docs/release/MODULE_TEST_MATRIX.md",
)

REPO_ROOT = Path(__file__).resolve().parents[4]
DOCS_RELEASE_DIR = REPO_ROOT / "docs" / "release"
STATE_FILE = Path(__file__).resolve().parents[1] / ".todoist_sync_state.json"

PRIORITY_TO_API = {"p1": 4, "p2": 3, "p3": 2, "p4": 1}


def _clean_md(text: str) -> str:
    text = text.replace("<br>", "; ").replace("<br/>", "; ").replace("<br />", "; ")
    text = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text)
    text = text.replace("`", "").replace("**", "").strip()
    text = re.sub(r"\s+", " ", text)
    return text


def _truncate(text: str, limit: int = 200) -> str:
    if len(text) <= limit:
        return text
    return text[: limit - 1].rstrip() + "…"


def _slugify(text: str) -> str:
    cleaned = _clean_md(text).lower()
    cleaned = re.sub(r"[^a-z0-9]+", "-", cleaned).strip("-")
    return cleaned


def _app_tokens(app_text: str) -> list[str]:
    tokens: list[str] = []
    for part in re.split(r"[,/]+", _clean_md(app_text)):
        part = re.sub(r"\([^)]*\)", "", part).strip()
        if not part:
            continue
        if "/" in part:
            part = part.split("/")[-1]
        slug = _slugify(part)
        if slug and slug not in tokens:
            tokens.append(slug)
    return tokens


def _make_item(
    *,
    item_id: str,
    section: str,
    title: str,
    description: str,
    completed: bool,
    priority: str,
    labels: list[str],
    status: str,
    source_file: str,
) -> dict[str, Any]:
    return {
        "id": item_id,
        "section": section,
        "title": _truncate(title, 200),
        "description": description.strip(),
        "completed": completed,
        "priority": priority,
        "api_priority": PRIORITY_TO_API.get(priority, 1),
        "labels": labels,
        "status": status,
        "source_file": source_file,
    }


def parse_release_status(path: Path) -> dict[str, dict[str, Any]]:
    items: dict[str, dict[str, Any]] = {}
    if not path.exists():
        return items
    pattern = re.compile(
        r"^\|\s*(Phase\s+\d+)\s*\|\s*([^|]+)\|\s*([^|]+)\|\s*([^|]+)\|\s*([^|]+)\|"
    )
    for line in path.read_text(encoding="utf-8").splitlines():
        m = pattern.match(line.strip())
        if not m:
            continue
        phase_raw, name_raw, status_raw, deliverable_raw, notes_raw = m.groups()
        phase_num = re.search(r"\d+", phase_raw).group(0)
        item_id = f"PHASE-{phase_num}"
        name = _clean_md(name_raw)
        status = _clean_md(status_raw)
        deliverable = _clean_md(deliverable_raw)
        notes = _clean_md(notes_raw)
        upper_status = status.upper()
        completed = upper_status.startswith("PASSED") or upper_status.startswith("VERIFIED")
        if completed:
            priority = "p4"
        elif upper_status.startswith("FAILED") or upper_status.startswith("BLOCKED"):
            priority = "p1"
        elif upper_status.startswith("IN PROGRESS"):
            priority = "p2"
        else:
            priority = "p3"
        desc = f"Status: {status} | Deliverable: {deliverable}\n{notes}"
        items[item_id] = _make_item(
            item_id=item_id,
            section="QA: Release Phases",
            title=f"[{item_id}] {name}",
            description=desc,
            completed=completed,
            priority=priority,
            labels=["qa-phase"],
            status=status,
            source_file="docs/release/RELEASE_STATUS.md",
        )
    return items


def parse_bug_register(path: Path) -> dict[str, dict[str, Any]]:
    items: dict[str, dict[str, Any]] = {}
    if not path.exists():
        return items
    pattern = re.compile(
        r"^\|\s*\*{0,2}(BUG-\d+)\*{0,2}\s*\|\s*([^|]+)\|\s*([^|]+)\|\s*([^|]+)\|\s*([^|]+)\|\s*([^|]+)\|"
    )
    for line in path.read_text(encoding="utf-8").splitlines():
        m = pattern.match(line.strip())
        if not m:
            continue
        bug_id, app_raw, feature_raw, sev_raw, status_raw, summary_raw = m.groups()
        app = _clean_md(app_raw)
        feature = _clean_md(feature_raw)
        severity = _clean_md(sev_raw).upper()
        status = _clean_md(status_raw)
        summary = _clean_md(summary_raw)
        upper_status = status.upper()
        completed = any(
            upper_status.startswith(prefix)
            for prefix in ("FIXED", "VERIFIED", "RESOLVED", "CLOSED")
        )
        sev_map = {"P0": "p1", "P1": "p2", "P2": "p3", "P3": "p4"}
        priority = sev_map.get(severity, "p3")
        labels = ["qa-bug"]
        if severity in {"P0", "P1", "P2", "P3"}:
            labels.append(severity.lower())
        for tok in _app_tokens(app_raw):
            if tok not in labels:
                labels.append(tok)
        desc = f"Status: {status} | Severity: {severity} | App: {app}\n{summary}"
        items[bug_id] = _make_item(
            item_id=bug_id,
            section="QA: Bugs",
            title=f"[{bug_id}] {app} — {feature}",
            description=desc,
            completed=completed,
            priority=priority,
            labels=labels,
            status=status,
            source_file="docs/release/BUG_REGISTER.md",
        )
    return items


def parse_frontend_tests(path: Path) -> dict[str, dict[str, Any]]:
    items: dict[str, dict[str, Any]] = {}
    if not path.exists():
        return items
    pattern = re.compile(
        r"^\|\s*`?(FT-\d+)`?\s*\|\s*([^|]+)\|\s*([^|]+)\|\s*([^|]+)\|\s*([^|]+)\|"
    )
    for line in path.read_text(encoding="utf-8").splitlines():
        m = pattern.match(line.strip())
        if not m:
            continue
        ft_id, app_raw, feature_raw, status_raw, notes_raw = m.groups()
        app = _clean_md(app_raw)
        feature = _clean_md(feature_raw)
        status = _clean_md(status_raw)
        notes = _clean_md(notes_raw)
        upper_status = status.upper()
        completed = upper_status.startswith("PASSED") or upper_status.startswith("VERIFIED")
        if completed:
            priority = "p4"
        elif upper_status.startswith("FAILED") or upper_status.startswith("BLOCKED"):
            priority = "p1"
        else:
            priority = "p2"
        labels = ["qa-frontend"]
        for tok in _app_tokens(app_raw):
            if tok not in labels:
                labels.append(tok)
        desc = f"Status: {status} | App: {app}\n{notes}"
        items[ft_id] = _make_item(
            item_id=ft_id,
            section="QA: Frontend Tests",
            title=f"[{ft_id}] {app} — {feature}",
            description=desc,
            completed=completed,
            priority=priority,
            labels=labels,
            status=status,
            source_file="docs/release/FRONTEND_TEST_REPORT.md",
        )
    return items


def parse_module_matrix(path: Path) -> dict[str, dict[str, Any]]:
    items: dict[str, dict[str, Any]] = {}
    if not path.exists():
        return items
    heading_re = re.compile(r"^##\s+\d+\.\s+`?([^`(]+)`?")
    row_re = re.compile(
        r"^\|\s*`?([A-Z]{2,4}-\d+)`?\s*\|\s*([^|]+)\|\s*([^|]+)\|\s*([^|]+)\|\s*([^|]+)\|"
    )
    current_app = "Unknown"
    for line in path.read_text(encoding="utf-8").splitlines():
        stripped = line.strip()
        hm = heading_re.match(stripped)
        if hm:
            current_app = _clean_md(hm.group(1))
            continue
        rm = row_re.match(stripped)
        if not rm:
            continue
        task_id, module_raw, routes_raw, tasks_raw, status_raw = rm.groups()
        module = _clean_md(module_raw)
        routes = _clean_md(routes_raw)
        tasks = _clean_md(tasks_raw)
        status = _clean_md(status_raw)
        upper_status = status.upper()
        completed = upper_status.startswith("PASSED") or upper_status.startswith("VERIFIED")
        if completed:
            priority = "p4"
        elif upper_status.startswith("FAILED"):
            priority = "p1"
        elif upper_status.startswith("BLOCKED"):
            priority = "p2"
        else:
            priority = "p3"
        labels = ["qa-module"]
        for tok in _app_tokens(current_app):
            if tok not in labels:
                labels.append(tok)
        desc = f"Status: {status} | App: {current_app}\nRoutes: {routes}\nVerify: {tasks}"
        items[task_id] = _make_item(
            item_id=task_id,
            section="QA: Module Test Matrix",
            title=f"[{task_id}] {current_app} — {module}",
            description=desc,
            completed=completed,
            priority=priority,
            labels=labels,
            status=status,
            source_file="docs/release/MODULE_TEST_MATRIX.md",
        )
    return items


def collect_all_items() -> dict[str, dict[str, Any]]:
    combined: dict[str, dict[str, Any]] = {}
    combined.update(parse_release_status(DOCS_RELEASE_DIR / "RELEASE_STATUS.md"))
    combined.update(parse_bug_register(DOCS_RELEASE_DIR / "BUG_REGISTER.md"))
    combined.update(parse_frontend_tests(DOCS_RELEASE_DIR / "FRONTEND_TEST_REPORT.md"))
    combined.update(parse_module_matrix(DOCS_RELEASE_DIR / "MODULE_TEST_MATRIX.md"))
    return combined


def snapshot_hash(items: dict[str, dict[str, Any]]) -> str:
    encoded = json.dumps(items, sort_keys=True, ensure_ascii=False).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()


def load_state() -> dict[str, Any] | None:
    if not STATE_FILE.exists():
        return None
    return json.loads(STATE_FILE.read_text(encoding="utf-8"))


def compute_diff(
    current: dict[str, dict[str, Any]],
    state: dict[str, Any] | None,
) -> list[dict[str, Any]]:
    previous = state.get("items", {}) if state else {}
    changes: list[dict[str, Any]] = []

    for item_id, item in current.items():
        if item_id not in previous:
            changes.append({"change_type": "added", "item": item})
            continue
        prev = previous[item_id]
        if not prev.get("completed") and item["completed"]:
            changes.append({"change_type": "completed", "item": item, "previous_status": prev.get("status")})
        elif prev.get("completed") and not item["completed"]:
            changes.append({"change_type": "reopened", "item": item, "previous_status": prev.get("status")})
        elif any(
            prev.get(k) != item.get(k)
            for k in ("section", "title", "description", "priority", "labels", "status")
        ):
            changes.append({"change_type": "updated", "item": item, "previous_status": prev.get("status")})

    for item_id, prev in previous.items():
        if item_id not in current:
            changes.append({"change_type": "removed", "item": prev})

    return changes


def build_summary(items: dict[str, dict[str, Any]]) -> dict[str, Any]:
    by_section: dict[str, dict[str, int]] = {
        sec: {"total": 0, "completed": 0, "remaining": 0} for sec in SECTIONS
    }
    total = 0
    completed = 0
    for item in items.values():
        sec = item["section"]
        bucket = by_section.setdefault(sec, {"total": 0, "completed": 0, "remaining": 0})
        bucket["total"] += 1
        total += 1
        if item["completed"]:
            bucket["completed"] += 1
            completed += 1
        else:
            bucket["remaining"] += 1
    return {
        "total": total,
        "completed": completed,
        "remaining": total - completed,
        "by_section": by_section,
    }


def cmd_status(include_full: bool) -> int:
    current = collect_all_items()
    state = load_state()
    changes = compute_diff(current, state)
    out: dict[str, Any] = {
        "project_name": PROJECT_NAME,
        "sections": SECTIONS,
        "initialized": state is not None,
        "in_sync": state is not None and len(changes) == 0,
        "summary": build_summary(current),
        "change_count": len(changes),
        "changes": changes,
    }
    if include_full:
        out["all_items"] = list(current.values())
    print(json.dumps(out, indent=2, ensure_ascii=False))
    return 0


def cmd_mark_synced(project_id: str | None, clear_dirty: str | None) -> int:
    current = collect_all_items()
    existing = load_state() or {}
    payload = {
        "project_name": PROJECT_NAME,
        "project_id": project_id or existing.get("project_id"),
        "synced_at": datetime.now(timezone.utc).isoformat(),
        "snapshot_hash": snapshot_hash(current),
        "items": current,
    }
    STATE_FILE.parent.mkdir(parents=True, exist_ok=True)
    STATE_FILE.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    if clear_dirty:
        dirty_path = Path(clear_dirty)
        if dirty_path.exists():
            dirty_path.unlink()
    print(
        json.dumps(
            {
                "ok": True,
                "state_file": str(STATE_FILE),
                "summary": build_summary(current),
            },
            indent=2,
        )
    )
    return 0


def _dirty_flag_path(payload: dict[str, Any]) -> Path | None:
    artifact_dir = payload.get("artifactDirectoryPath")
    if not artifact_dir:
        return None
    return Path(artifact_dir) / "scratch" / "qa_todoist_dirty.json"


def _extract_edited_path(payload: dict[str, Any]) -> str:
    tool_call = payload.get("toolCall") or {}
    args = tool_call.get("args") or {}
    for key in ("Path", "TargetFile", "path", "target_file"):
        val = args.get(key)
        if isinstance(val, str) and val:
            return val.replace("\\", "/")
    return ""


def cmd_hook_post_tool() -> int:
    try:
        raw = sys.stdin.read().strip()
        payload = json.loads(raw) if raw else {}
        if payload.get("error"):
            print("{}")
            return 0
        edited_path = _extract_edited_path(payload)
        matched = next((tf for tf in TRACKED_FILES if edited_path.endswith(tf)), None)
        if matched:
            dirty_path = _dirty_flag_path(payload)
            if dirty_path is not None:
                dirty_path.parent.mkdir(parents=True, exist_ok=True)
                existing_files: list[str] = []
                if dirty_path.exists():
                    try:
                        existing_files = json.loads(dirty_path.read_text(encoding="utf-8")).get("files", [])
                    except Exception:
                        existing_files = []
                if matched not in existing_files:
                    existing_files.append(matched)
                dirty_path.write_text(
                    json.dumps(
                        {
                            "dirty": True,
                            "files": existing_files,
                            "updatedAt": datetime.now(timezone.utc).isoformat(),
                        }
                    ),
                    encoding="utf-8",
                )
    except Exception:
        pass
    print("{}")
    return 0


def cmd_hook_stop() -> int:
    try:
        raw = sys.stdin.read().strip()
        payload = json.loads(raw) if raw else {}
        if payload.get("terminationReason") != "NO_TOOL_CALL":
            print("{}")
            return 0
        if payload.get("continuationActive") is True:
            print("{}")
            return 0
        dirty_path = _dirty_flag_path(payload)
        if dirty_path is None or not dirty_path.exists():
            print("{}")
            return 0
        dirty_path.unlink(missing_ok=True)
        current = collect_all_items()
        state = load_state()
        changes = compute_diff(current, state)
        if state is not None and len(changes) == 0:
            print("{}")
            return 0
        reason = (
            f"QA release docs in docs/release/ were updated during this turn with {len(changes)} "
            f"unsynced Todoist change(s). Sync them to Todoist project '{PROJECT_NAME}' using the "
            "`todoist` MCP server as documented in .agents/skills/qa-orchestrator/SKILL.md: run "
            "`python3 .agents/skills/qa-orchestrator/scripts/qa_todoist_diff.py status`, apply the "
            "create/update/complete/reopen actions via `todoist` MCP tools, and then run "
            "`python3 .agents/skills/qa-orchestrator/scripts/qa_todoist_diff.py mark-synced`. "
            "If the `todoist` MCP server is unavailable or unauthenticated, inform the user to run "
            "`/mcp` and authenticate `todoist` with ifeanyireed@gmail.com instead of retrying."
        )
        print(json.dumps({"decision": "continue", "reason": reason}))
        return 0
    except Exception:
        print("{}")
        return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="QA Orchestrator Todoist sync helper")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_status = sub.add_parser("status", help="Show diff against local Todoist sync state")
    p_status.add_argument("--full", action="store_true", help="Include all parsed items")

    p_mark = sub.add_parser("mark-synced", help="Persist current snapshot as synced")
    p_mark.add_argument("--project-id", default=None, help="Optional Todoist project ID")
    p_mark.add_argument("--clear-dirty", default=None, help="Optional dirty flag path to remove")

    sub.add_parser("hook-post-tool", help="Antigravity PostToolUse hook handler")
    sub.add_parser("hook-stop", help="Antigravity Stop hook handler")

    args = parser.parse_args()
    if args.cmd == "status":
        return cmd_status(args.full)
    if args.cmd == "mark-synced":
        return cmd_mark_synced(args.project_id, args.clear_dirty)
    if args.cmd == "hook-post-tool":
        return cmd_hook_post_tool()
    if args.cmd == "hook-stop":
        return cmd_hook_stop()
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
