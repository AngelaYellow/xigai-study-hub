import json
import re
from pathlib import Path

ROOT = Path(r"D:\Works\Junior\习概\xigai-study-hub")
CHAPTERS_DIR = ROOT / "content" / "chapters"

def main():
    clean_bank = {q["id"]: q for q in json.loads((ROOT / "content" / "clean_bank_575.json").read_text(encoding="utf-8"))}
    files = sorted(CHAPTERS_DIR.glob("ch??.json"))

    total_q = 0
    total_tf = 0
    tf_true = 0
    tf_false = 0
    issues = []

    for fp in files:
        ch = json.loads(fp.read_text(encoding="utf-8"))
        cid = ch["chapter_id"]
        for q in ch["questions"]:
            total_q += 1
            qid = q["id"]
            qtype = q["type"]
            ans = q["answer"]
            exp = q.get("explanation", "").strip()

            if qtype == "single":
                if len(ans) != 1 or ans not in q["options"]:
                    issues.append((cid, qid, "BAD_SINGLE_ANS", ans))
                if qid in clean_bank and clean_bank[qid]["answer"] != ans:
                    issues.append((cid, qid, "MISMATCH_CLEAN_BANK", f"{ans} vs {clean_bank[qid]['answer']}"))
            elif qtype == "multi":
                if len(ans) < 2 or any(c not in q["options"] for c in ans):
                    issues.append((cid, qid, "BAD_MULTI_ANS", ans))
                if qid in clean_bank and clean_bank[qid]["answer"] != ans:
                    issues.append((cid, qid, "MISMATCH_CLEAN_BANK", f"{ans} vs {clean_bank[qid]['answer']}"))
            elif qtype == "tf":
                total_tf += 1
                if ans == "T":
                    tf_true += 1
                    if re.match(r"^(错误|错|表述错误|说法错误|命题错误)", exp):
                        issues.append((cid, qid, "TF_T_EXP_SAYS_FALSE", exp[:60]))
                elif ans == "F":
                    tf_false += 1
                    if re.match(r"^(正确|对|表述正确|说法正确|命题正确)", exp):
                        issues.append((cid, qid, "TF_F_EXP_SAYS_TRUE", exp[:60]))
                else:
                    issues.append((cid, qid, "BAD_TF_ANS", ans))

    print(f"Audited {len(files)} chapters | Total Qs: {total_q} | Authored TF: {total_tf} (True: {tf_true}, False: {tf_false})")
    print(f"Programmatic consistency issues: {len(issues)}")
    for iss in issues:
        print("  ISSUE:", iss)

if __name__ == "__main__":
    main()
