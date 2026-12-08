import json
import sys
from pathlib import Path

ROOT = Path(r"D:\Works\Junior\习概\xigai-study-hub")
CONTENT_DIR = ROOT / "content"
CHAPTERS_DIR = CONTENT_DIR / "chapters"


def assemble_chapter(chapter_id: str, authored_path: Path) -> Path:
    clean_bank = json.loads((CONTENT_DIR / "clean_bank_575.json").read_text(encoding="utf-8"))
    authored = json.loads(authored_path.read_text(encoding="utf-8"))

    ch_yunyu = [q for q in clean_bank if q["chapter_id"] == chapter_id]
    yunyu_by_id = {q["id"]: q for q in ch_yunyu}
    valid_nodes = {n["node_id"] for n in authored["knowledge_nodes"]}
    node_order = {n["node_id"]: i for i, n in enumerate(authored["knowledge_nodes"])}
    valid_kps = {
        kp["kp_id"]: n["node_id"]
        for n in authored["knowledge_nodes"]
        for kp in n.get("knowledge_points", [])
    }

    mapping = authored["yunyu_mapping"]
    missing = set(yunyu_by_id.keys()) - set(mapping.keys())
    extra = set(mapping.keys()) - set(yunyu_by_id.keys())
    assert not missing and not extra, f"Coverage mismatch! missing={missing}, extra={extra}"

    questions = []
    for qid, q in yunyu_by_id.items():
        m = mapping[qid]
        nid = m["node_id"]
        kp_id = m.get("kp_id", "")
        assert nid in valid_nodes, f"Invalid node_id {nid} for {qid}"
        if kp_id:
            assert kp_id in valid_kps, f"Invalid kp_id {kp_id} for {qid}"
        questions.append(
            {
                **q,
                "node_id": nid,
                "kp_id": kp_id,
                "verbatim_status": m.get("verbatim_status", "教材核心概括"),
                "page_ref": m.get("page_ref", ""),
                "verbatim_ref": m.get("verbatim_ref", ""),
                "explanation": m["explanation"],
                "exam_focus": m.get("exam_focus", "核心考点"),
            }
        )

    tf_seen = set()
    for tf in authored.get("true_false_questions", []):
        tf_id = tf["id"]
        assert tf_id not in tf_seen, f"Duplicate TF id {tf_id}"
        tf_seen.add(tf_id)
        assert tf["node_id"] in valid_nodes, f"Invalid node_id {tf['node_id']} for {tf_id}"
        kp_id = tf.get("kp_id", "")
        if kp_id:
            assert kp_id in valid_kps, f"Invalid kp_id {kp_id} for {tf_id}"
        questions.append(
            {
                "id": tf_id,
                "chapter_id": chapter_id,
                "original_chapter_id": chapter_id,
                "rerouted": False,
                "type": "tf",
                "source": "authored_2023",
                "source_quiz": "2023版教材精编判断题",
                "source_no": None,
                "node_id": tf["node_id"],
                "kp_id": kp_id,
                "stem": tf["stem"],
                "options": {"T": "正确", "F": "错误"},
                "answer": "T" if tf["answer"] else "F",
                "platform_answer": None,
                "raw_platform_stem": None,
                "errata_type": None,
                "errata_note": None,
                "legacy_note": None,
                "is_legacy_removed": False,
                "trap_type": tf.get("trap_type", "核心定性判断"),
                "verbatim_status": "教材原话精编",
                "page_ref": tf.get("page_ref", ""),
                "verbatim_ref": tf.get("verbatim_ref", ""),
                "explanation": tf["explanation"],
                "exam_focus": tf.get("trap_type", "判断题"),
                "first_pass": None,
            }
        )

    type_rank = {"single": 0, "multi": 1, "tf": 2}
    questions.sort(key=lambda x: (node_order[x["node_id"]], type_rank[x["type"]], x["id"]))

    final_bundle = {
        "chapter_id": authored["chapter_id"],
        "title": authored["title"],
        "pages": authored["pages"],
        "overview": authored["overview"],
        "knowledge_nodes": authored["knowledge_nodes"],
        "questions": questions,
        "stats": {
            "total": len(questions),
            "single": sum(1 for q in questions if q["type"] == "single"),
            "multi": sum(1 for q in questions if q["type"] == "multi"),
            "tf": sum(1 for q in questions if q["type"] == "tf"),
            "nodes": len(authored["knowledge_nodes"]),
            "directory_judgments": len(authored["overview"].get("directory_judgments", [])),
        },
    }

    out_path = CHAPTERS_DIR / f"{chapter_id}.json"
    out_path.write_text(json.dumps(final_bundle, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[ASSEMBLED] {chapter_id} -> {out_path}")
    print(f"  Stats: {final_bundle['stats']}")
    return out_path


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python assemble_chapter.py <chapter_id> <authored_json_path>")
        sys.exit(1)
    assemble_chapter(sys.argv[1], Path(sys.argv[2]))
