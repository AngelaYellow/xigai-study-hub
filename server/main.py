import json
import os
import sqlite3
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

ROOT_DIR = Path(__file__).resolve().parent.parent
CONTENT_DIR = ROOT_DIR / "content"
CHAPTERS_DIR = CONTENT_DIR / "chapters"
WEB_DIST_DIR = ROOT_DIR / "web" / "dist"
DB_DIR = Path(__file__).resolve().parent / "data"
DB_PATH = DB_DIR / "study.db"

app = FastAPI(title="习概 2023 版期末满分知识库 API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def get_conn() -> sqlite3.Connection:
    DB_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    return conn


_JSON_CACHE: Dict[Path, tuple[float, Any]] = {}


def load_json(path: Path) -> Any:
    if not path.exists():
        return None
    mtime = path.stat().st_mtime
    cached = _JSON_CACHE.get(path)
    if cached and cached[0] == mtime:
        return cached[1]
    data = json.loads(path.read_text(encoding="utf-8"))
    _JSON_CACHE[path] = (mtime, data)
    return data


def init_db_and_seed() -> None:
    conn = get_conn()
    cur = conn.cursor()
    cur.executescript(
        """
        CREATE TABLE IF NOT EXISTS question_progress (
            question_id TEXT PRIMARY KEY,
            chapter_id TEXT NOT NULL,
            node_id TEXT DEFAULT '',
            q_type TEXT NOT NULL,
            attempts INTEGER DEFAULT 0,
            wrong_count INTEGER DEFAULT 0,
            streak INTEGER DEFAULT 0,
            status TEXT DEFAULT 'unseen',
            starred INTEGER DEFAULT 0,
            last_user_answer TEXT DEFAULT '',
            last_is_correct INTEGER,
            last_attempted_at TEXT,
            next_review_at TEXT,
            seeded_first_pass INTEGER DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS attempt_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            question_id TEXT NOT NULL,
            chapter_id TEXT NOT NULL,
            node_id TEXT DEFAULT '',
            q_type TEXT NOT NULL,
            mode TEXT DEFAULT 'practice',
            user_answer TEXT NOT NULL,
            is_correct INTEGER NOT NULL,
            duration_ms INTEGER DEFAULT 0,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS node_study_state (
            node_id TEXT PRIMARY KEY,
            chapter_id TEXT NOT NULL,
            cloze_mastered INTEGER DEFAULT 0,
            user_note TEXT DEFAULT '',
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS mock_exams (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            chapter_scope TEXT NOT NULL,
            total_questions INTEGER NOT NULL,
            correct_count INTEGER NOT NULL,
            score REAL NOT NULL,
            max_score REAL NOT NULL,
            duration_sec INTEGER DEFAULT 0,
            breakdown_json TEXT NOT NULL,
            wrong_ids_json TEXT NOT NULL,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS study_bookmark (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            tab TEXT NOT NULL DEFAULT 'study',
            chapter_id TEXT NOT NULL,
            chapter_title TEXT DEFAULT '',
            view_mode TEXT DEFAULT 'overview',
            node_id TEXT DEFAULT '',
            node_title TEXT DEFAULT '',
            updated_at TEXT NOT NULL
        );
        """
    )

    # Seed first-pass 575 records if DB is fresh
    existing_count = cur.execute("SELECT COUNT(*) FROM question_progress").fetchone()[0]
    if existing_count == 0:
        seed_path = CONTENT_DIR / "seed_first_pass.json"
        seed_items = load_json(seed_path) or []
        ts = now_iso()
        for item in seed_items:
            is_ok = bool(item["is_correct"])
            status = "learning" if is_ok else "weak"
            streak = 1 if is_ok else 0
            wrong_cnt = 0 if is_ok else 1
            next_rev = (
                (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
                if is_ok
                else ts
            )
            cur.execute(
                """
                INSERT OR IGNORE INTO question_progress (
                    question_id, chapter_id, node_id, q_type,
                    attempts, wrong_count, streak, status, starred,
                    last_user_answer, last_is_correct, last_attempted_at, next_review_at, seeded_first_pass
                ) VALUES (?, ?, '', ?, 1, ?, ?, ?, 0, ?, ?, ?, ?, 1)
                """,
                (
                    item["question_id"],
                    item["chapter_id"],
                    item["type"],
                    wrong_cnt,
                    streak,
                    status,
                    item.get("user_selected", ""),
                    1 if is_ok else 0,
                    ts,
                    next_rev,
                ),
            )
    conn.commit()
    conn.close()


@app.on_event("startup")
def on_startup() -> None:
    init_db_and_seed()


def get_all_progress_map(conn: sqlite3.Connection) -> Dict[str, Dict[str, Any]]:
    rows = conn.execute("SELECT * FROM question_progress").fetchall()
    return {r["question_id"]: dict(r) for r in rows}


def get_all_node_state_map(conn: sqlite3.Connection) -> Dict[str, Dict[str, Any]]:
    rows = conn.execute("SELECT * FROM node_study_state").fetchall()
    return {r["node_id"]: dict(r) for r in rows}


def get_bookmark_row(conn: sqlite3.Connection) -> Optional[Dict[str, Any]]:
    row = conn.execute("SELECT * FROM study_bookmark WHERE id = 1").fetchone()
    return dict(row) if row else None


def load_chapter_bundle(chapter_id: str) -> Optional[Dict[str, Any]]:
    p = CHAPTERS_DIR / f"{chapter_id}.json"
    return load_json(p)


class AttemptPayload(BaseModel):
    question_id: str
    chapter_id: str
    node_id: str = ""
    q_type: str  # single | multi | tf
    mode: str = "practice"  # study | practice | weakness | exam
    user_answer: str
    is_correct: bool
    duration_ms: int = 0


class StarPayload(BaseModel):
    question_id: str
    chapter_id: str
    q_type: str
    node_id: str = ""
    starred: bool


class NodeStatePayload(BaseModel):
    chapter_id: str
    cloze_mastered: int  # 0=未自测, 1=模糊, 2=已熟背
    user_note: str = ""


class BookmarkPayload(BaseModel):
    tab: str = "study"
    chapter_id: str
    chapter_title: str = ""
    view_mode: str = "overview"
    node_id: str = ""
    node_title: str = ""


class MockExamPayload(BaseModel):
    title: str
    chapter_scope: str
    total_questions: int
    correct_count: int
    score: float
    max_score: float
    duration_sec: int = 0
    breakdown: Dict[str, Any]
    wrong_ids: List[str]


@app.get("/api/health")
def health() -> Dict[str, Any]:
    return {"status": "ok", "db": str(DB_PATH), "time": now_iso()}


@app.get("/api/overview")
def get_overview() -> Dict[str, Any]:
    manifest = load_json(CONTENT_DIR / "chapters_manifest.json") or []
    errata = load_json(CONTENT_DIR / "errata_2023.json") or []
    conn = get_conn()
    prog_map = get_all_progress_map(conn)
    node_map = get_all_node_state_map(conn)
    exams = [
        dict(r)
        for r in conn.execute(
            "SELECT * FROM mock_exams ORDER BY id DESC LIMIT 10"
        ).fetchall()
    ]
    recent_attempts_today = conn.execute(
        "SELECT COUNT(*) FROM attempt_logs WHERE substr(created_at, 1, 10) = ?",
        (datetime.now(timezone.utc).strftime("%Y-%m-%d"),),
    ).fetchone()[0]
    bookmark = get_bookmark_row(conn)
    conn.close()

    chapters_out = []
    global_total = 0
    global_weak = 0
    global_mastered = 0
    global_learning = 0
    global_unseen = 0
    global_tf_total = 0

    for ch in manifest:
        cid = ch["id"]
        bundle = load_chapter_bundle(cid)
        structured_ready = bundle is not None

        q_ids: List[str] = []
        tf_count = 0
        node_count = 0
        node_mastered_count = 0

        if bundle:
            q_ids = [q["id"] for q in bundle.get("questions", [])]
            tf_count = sum(1 for q in bundle.get("questions", []) if q["type"] == "tf")
            nodes = bundle.get("knowledge_nodes", [])
            node_count = len(nodes)
            node_mastered_count = sum(
                1 for n in nodes if node_map.get(n["node_id"], {}).get("cloze_mastered", 0) == 2
            )
        else:
            q_ids = [qid for qid, p in prog_map.items() if p["chapter_id"] == cid]

        c_total = len(q_ids)
        c_weak = 0
        c_mastered = 0
        c_learning = 0
        c_unseen = 0
        for qid in q_ids:
            st = prog_map.get(qid, {}).get("status", "unseen")
            if st == "weak":
                c_weak += 1
            elif st == "mastered":
                c_mastered += 1
            elif st == "learning":
                c_learning += 1
            else:
                c_unseen += 1

        global_total += c_total
        global_weak += c_weak
        global_mastered += c_mastered
        global_learning += c_learning
        global_unseen += c_unseen
        global_tf_total += tf_count

        chapters_out.append(
            {
                **ch,
                "structured_ready": structured_ready,
                "total_questions": c_total,
                "tf_total": tf_count,
                "node_count": node_count,
                "node_mastered_count": node_mastered_count,
                "weak_count": c_weak,
                "learning_count": c_learning,
                "mastered_count": c_mastered,
                "unseen_count": c_unseen,
                "mastery_pct": round(((c_mastered + 0.5 * c_learning) / c_total) * 100, 1)
                if c_total
                else 0.0,
            }
        )

    for e in exams:
        e["breakdown"] = json.loads(e.pop("breakdown_json"))
        e["wrong_ids"] = json.loads(e.pop("wrong_ids_json"))

    return {
        "summary": {
            "total_chapters": len(manifest),
            "ready_chapters": sum(1 for c in chapters_out if c["structured_ready"]),
            "total_questions": global_total,
            "yunyu_total": 575,
            "tf_total": global_tf_total,
            "weak_count": global_weak,
            "learning_count": global_learning,
            "mastered_count": global_mastered,
            "unseen_count": global_unseen,
            "errata_total": len(errata),
            "attempts_today": recent_attempts_today,
        },
        "bookmark": bookmark,
        "chapters": chapters_out,
        "recent_exams": exams,
    }


@app.get("/api/chapters/{chapter_id}")
def get_chapter_detail(chapter_id: str) -> Dict[str, Any]:
    bundle = load_chapter_bundle(chapter_id)
    if not bundle:
        raise HTTPException(
            status_code=404,
            detail=f"章节 {chapter_id} 尚未完成三层精建（当前已开放样板章：ch08）",
        )
    conn = get_conn()
    prog_map = get_all_progress_map(conn)
    node_map = get_all_node_state_map(conn)
    conn.close()

    enriched_questions = []
    for q in bundle.get("questions", []):
        p = prog_map.get(q["id"])
        enriched_questions.append(
            {
                **q,
                "progress": p
                or {
                    "question_id": q["id"],
                    "chapter_id": chapter_id,
                    "node_id": q.get("node_id", ""),
                    "q_type": q["type"],
                    "attempts": 0,
                    "wrong_count": 0,
                    "streak": 0,
                    "status": "unseen",
                    "starred": 0,
                    "last_user_answer": "",
                    "last_is_correct": None,
                    "last_attempted_at": None,
                    "next_review_at": None,
                },
            }
        )

    # Enrich each node with live stats
    q_by_node: Dict[str, List[Dict[str, Any]]] = {}
    for q in enriched_questions:
        nid = q.get("node_id", "")
        q_by_node.setdefault(nid, []).append(q)

    enriched_nodes = []
    for n in bundle.get("knowledge_nodes", []):
        nid = n["node_id"]
        nqs = q_by_node.get(nid, [])
        n_weak = sum(1 for x in nqs if x["progress"]["status"] == "weak")
        n_mastered = sum(1 for x in nqs if x["progress"]["status"] == "mastered")
        n_learning = sum(1 for x in nqs if x["progress"]["status"] == "learning")
        nstate = node_map.get(nid) or {
            "node_id": nid,
            "chapter_id": chapter_id,
            "cloze_mastered": 0,
            "user_note": "",
            "updated_at": None,
        }
        enriched_nodes.append(
            {
                **n,
                "study_state": nstate,
                "stats": {
                    "total": len(nqs),
                    "single": sum(1 for x in nqs if x["type"] == "single"),
                    "multi": sum(1 for x in nqs if x["type"] == "multi"),
                    "tf": sum(1 for x in nqs if x["type"] == "tf"),
                    "weak": n_weak,
                    "learning": n_learning,
                    "mastered": n_mastered,
                },
            }
        )

    return {
        **bundle,
        "knowledge_nodes": enriched_nodes,
        "questions": enriched_questions,
    }


@app.post("/api/attempts")
def record_attempt(payload: AttemptPayload) -> Dict[str, Any]:
    conn = get_conn()
    cur = conn.cursor()
    ts = now_iso()

    row = cur.execute(
        "SELECT * FROM question_progress WHERE question_id = ?",
        (payload.question_id,),
    ).fetchone()

    if row:
        attempts = row["attempts"] + 1
        wrong_count = row["wrong_count"] + (0 if payload.is_correct else 1)
        streak = (row["streak"] + 1) if payload.is_correct else 0
        starred = row["starred"]
    else:
        attempts = 1
        wrong_count = 0 if payload.is_correct else 1
        streak = 1 if payload.is_correct else 0
        starred = 0

    # Mastery promotion rule: need 2 consecutive correct answers to become mastered
    if not payload.is_correct:
        status = "weak"
        next_review = (datetime.now(timezone.utc) + timedelta(minutes=10)).isoformat()
    elif streak >= 2:
        status = "mastered"
        days = 4 if streak == 2 else 10
        next_review = (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()
    else:
        status = "learning"
        next_review = (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()

    cur.execute(
        """
        INSERT INTO question_progress (
            question_id, chapter_id, node_id, q_type,
            attempts, wrong_count, streak, status, starred,
            last_user_answer, last_is_correct, last_attempted_at, next_review_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(question_id) DO UPDATE SET
            node_id = CASE WHEN excluded.node_id != '' THEN excluded.node_id ELSE question_progress.node_id END,
            attempts = excluded.attempts,
            wrong_count = excluded.wrong_count,
            streak = excluded.streak,
            status = excluded.status,
            last_user_answer = excluded.last_user_answer,
            last_is_correct = excluded.last_is_correct,
            last_attempted_at = excluded.last_attempted_at,
            next_review_at = excluded.next_review_at
        """,
        (
            payload.question_id,
            payload.chapter_id,
            payload.node_id,
            payload.q_type,
            attempts,
            wrong_count,
            streak,
            status,
            starred,
            payload.user_answer,
            1 if payload.is_correct else 0,
            ts,
            next_review,
        ),
    )

    cur.execute(
        """
        INSERT INTO attempt_logs (
            question_id, chapter_id, node_id, q_type, mode,
            user_answer, is_correct, duration_ms, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            payload.question_id,
            payload.chapter_id,
            payload.node_id,
            payload.q_type,
            payload.mode,
            payload.user_answer,
            1 if payload.is_correct else 0,
            payload.duration_ms,
            ts,
        ),
    )
    conn.commit()
    updated = dict(
        cur.execute(
            "SELECT * FROM question_progress WHERE question_id = ?",
            (payload.question_id,),
        ).fetchone()
    )
    conn.close()
    return {"ok": True, "progress": updated}


@app.post("/api/star")
def toggle_star(payload: StarPayload) -> Dict[str, Any]:
    conn = get_conn()
    cur = conn.cursor()
    cur.execute(
        """
        INSERT INTO question_progress (question_id, chapter_id, node_id, q_type, starred)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(question_id) DO UPDATE SET starred = excluded.starred
        """,
        (
            payload.question_id,
            payload.chapter_id,
            payload.node_id,
            payload.q_type,
            1 if payload.starred else 0,
        ),
    )
    conn.commit()
    conn.close()
    return {"ok": True, "starred": payload.starred}


@app.post("/api/nodes/{node_id}/state")
def update_node_state(node_id: str, payload: NodeStatePayload) -> Dict[str, Any]:
    conn = get_conn()
    ts = now_iso()
    conn.execute(
        """
        INSERT INTO node_study_state (node_id, chapter_id, cloze_mastered, user_note, updated_at)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(node_id) DO UPDATE SET
            cloze_mastered = excluded.cloze_mastered,
            user_note = excluded.user_note,
            updated_at = excluded.updated_at
        """,
        (node_id, payload.chapter_id, payload.cloze_mastered, payload.user_note, ts),
    )
    conn.commit()
    conn.close()
    return {
        "ok": True,
        "state": {
            "node_id": node_id,
            "chapter_id": payload.chapter_id,
            "cloze_mastered": payload.cloze_mastered,
            "user_note": payload.user_note,
            "updated_at": ts,
        },
    }


@app.post("/api/mock-exams")
def save_mock_exam(payload: MockExamPayload) -> Dict[str, Any]:
    conn = get_conn()
    cur = conn.cursor()
    ts = now_iso()
    cur.execute(
        """
        INSERT INTO mock_exams (
            title, chapter_scope, total_questions, correct_count,
            score, max_score, duration_sec, breakdown_json, wrong_ids_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            payload.title,
            payload.chapter_scope,
            payload.total_questions,
            payload.correct_count,
            payload.score,
            payload.max_score,
            payload.duration_sec,
            json.dumps(payload.breakdown, ensure_ascii=False),
            json.dumps(payload.wrong_ids, ensure_ascii=False),
            ts,
        ),
    )
    exam_id = cur.lastrowid
    conn.commit()
    conn.close()
    return {"ok": True, "id": exam_id, "created_at": ts}


@app.get("/api/bookmark")
def read_bookmark() -> Dict[str, Any]:
    conn = get_conn()
    bm = get_bookmark_row(conn)
    conn.close()
    return {"bookmark": bm}


@app.post("/api/bookmark")
def save_bookmark(payload: BookmarkPayload) -> Dict[str, Any]:
    conn = get_conn()
    ts = now_iso()
    conn.execute(
        """
        INSERT INTO study_bookmark (
            id, tab, chapter_id, chapter_title, view_mode, node_id, node_title, updated_at
        ) VALUES (1, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
            tab = excluded.tab,
            chapter_id = excluded.chapter_id,
            chapter_title = excluded.chapter_title,
            view_mode = excluded.view_mode,
            node_id = excluded.node_id,
            node_title = excluded.node_title,
            updated_at = excluded.updated_at
        """,
        (
            payload.tab,
            payload.chapter_id,
            payload.chapter_title,
            payload.view_mode,
            payload.node_id,
            payload.node_title,
            ts,
        ),
    )
    conn.commit()
    bm = get_bookmark_row(conn)
    conn.close()
    return {"ok": True, "bookmark": bm}


@app.get("/api/errata")
def get_errata() -> Dict[str, Any]:
    errata = load_json(CONTENT_DIR / "errata_2023.json") or []
    return {"total": len(errata), "items": errata}


@app.get("/api/full-bank")
def get_full_bank() -> Dict[str, Any]:
    """Return all questions across all ready chapters with live user progress for cross-chapter drills & 100-pt full mock exams."""
    manifest = load_json(CONTENT_DIR / "chapters_manifest.json") or []
    conn = get_conn()
    prog_map = get_all_progress_map(conn)
    conn.close()

    all_questions: List[Dict[str, Any]] = []
    node_title_map: Dict[str, str] = {}
    chapter_title_map: Dict[str, str] = {}

    for ch in manifest:
        cid = ch["id"]
        bundle = load_chapter_bundle(cid)
        if not bundle:
            continue
        chapter_title_map[cid] = bundle["title"]
        for n in bundle.get("knowledge_nodes", []):
            node_title_map[n["node_id"]] = f"{bundle['title']} {n['subsection_title']}"
        for q in bundle.get("questions", []):
            p = prog_map.get(q["id"])
            all_questions.append(
                {
                    **q,
                    "progress": p
                    or {
                        "question_id": q["id"],
                        "chapter_id": cid,
                        "node_id": q.get("node_id", ""),
                        "q_type": q["type"],
                        "attempts": 0,
                        "wrong_count": 0,
                        "streak": 0,
                        "status": "unseen",
                        "starred": 0,
                        "last_user_answer": "",
                        "last_is_correct": None,
                        "last_attempted_at": None,
                        "next_review_at": None,
                    },
                }
            )

    return {
        "total": len(all_questions),
        "chapter_titles": chapter_title_map,
        "node_titles": node_title_map,
        "questions": all_questions,
    }


# Serve built frontend in production / LAN single-server mode
if WEB_DIST_DIR.exists():
    assets_dir = WEB_DIST_DIR / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        candidate = WEB_DIST_DIR / full_path
        if full_path and candidate.exists() and candidate.is_file():
            return FileResponse(str(candidate))
        return FileResponse(str(WEB_DIST_DIR / "index.html"))
