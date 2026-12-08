import json
import re
from collections import Counter
from pathlib import Path

ROOT = Path(r"D:\Works\Junior\习概\xigai-study-hub")
BOOK_DIR = Path(r"D:\Works\Junior\习概")

def verify_all():
    manifest = json.loads((ROOT / "content" / "chapters_manifest.json").read_text(encoding="utf-8"))
    book_map = {m["id"]: m["book_file"] for m in manifest}
    files = sorted((ROOT / "content" / "chapters").glob("ch??.json"))
    total_issues = 0

    for fp in files:
        ch_id = fp.stem
        book_filename = book_map[ch_id]
        ch = json.loads(fp.read_text(encoding="utf-8"))
        book = (BOOK_DIR / book_filename).read_text(encoding="utf-8")
        book_norm = re.sub(r"\[\d+\]|[\s\*\(\)（）“”\"'‘’—\-\u3000#<>]+", "", book)

        ov_str = json.dumps(ch["overview"], ensure_ascii=False)
        kn_str = json.dumps(ch["knowledge_nodes"], ensure_ascii=False)
        qs_str = json.dumps(ch["questions"], ensure_ascii=False)
        slash_cnt = ov_str.count("/") + kn_str.count("/") + qs_str.count("/")
        dot_cnt = ov_str.count("·") + kn_str.count("·") + qs_str.count("·")

        kps = [kp for n in ch["knowledge_nodes"] for kp in n["knowledge_points"]]
        matched = 0
        mismatches = []
        for kp in kps:
            q = re.sub(r"\{\{|\}\}", "", kp["verbatim_quote"])
            chunks = [c for c in re.split(r"……|\.\.\.", q) if len(c.strip()) >= 8]
            all_ok = True
            for c in chunks:
                cn = re.sub(r"[\s\*\(\)（）“”\"'‘’—\-\u3000]+", "", c)
                if cn[:18] not in book_norm:
                    all_ok = False
            if all_ok:
                matched += 1
            else:
                mismatches.append((kp["kp_id"], kp["textbook_loc"], q[:45]))

        qs = ch["questions"]
        has_vref = sum(1 for q in qs if q.get("verbatim_ref"))
        has_kp = sum(1 for q in qs if q.get("kp_id"))
        st_dist = dict(Counter(q.get("verbatim_status") for q in qs))
        print(f"[{ch_id}] qs={len(qs)} (single={ch['stats']['single']} multi={ch['stats']['multi']} tf={ch['stats']['tf']}) | nodes={len(ch['knowledge_nodes'])} kps={len(kps)} | verbatim={matched}/{len(kps)} | '/'={slash_cnt} '·'={dot_cnt} | vref={has_vref}/{len(qs)} kp={has_kp}/{len(qs)}")
        if slash_cnt or dot_cnt or mismatches or has_vref < len(qs) or has_kp < len(qs):
            total_issues += 1
            for m in mismatches[:5]:
                print("   [QUOTE CHECK]", m)

    print(f"\nVerified {len(files)} chapters. Chapters with any warnings: {total_issues}")

if __name__ == "__main__":
    verify_all()
