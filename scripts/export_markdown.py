import json
import re
from pathlib import Path

ROOT = Path(r"D:\Works\Junior\习概\xigai-study-hub")
CHAPTERS_DIR = ROOT / "content" / "chapters"
EXPORT_ANS = ROOT / "exports" / "01_有答案_三层精讲与题库版"
EXPORT_BLANK = ROOT / "exports" / "02_无答案_纯粹刷题卷"


def render_red_bold(text: str) -> str:
    return re.sub(r"\{\{(.+?)\}\}", r'<span style="color:#B83227">**\1**</span>', text)


def mermaid_escape(label: str) -> str:
    return label.replace('"', "'").replace("\n", " ")


def render_sub_mindmap_mermaid(tree: dict) -> list[str]:
    lines = ["```mermaid", "mindmap"]
    lines.append(f'  root(("{mermaid_escape(tree["label"])}"))')
    for child in tree.get("children", []):
        badge = f"[{child['badge']}] " if child.get("badge") else ""
        lines.append(f'    {mermaid_escape(badge + child["label"])}')
        for leaf in child.get("children", []):
            lines.append(f'      {mermaid_escape(leaf["label"])}')
    lines.append("```")
    return lines


def export_chapter(bundle_path: Path) -> None:
    data = json.loads(bundle_path.read_text(encoding="utf-8"))
    cid = data["chapter_id"]
    title = data["title"]
    pages = data["pages"]
    ov = data["overview"]
    nodes = data["knowledge_nodes"]
    qs = data["questions"]
    st = data["stats"]

    q_by_node = {}
    q_by_kp = {}
    for q in qs:
        q_by_node.setdefault(q["node_id"], []).append(q)
        if q.get("kp_id"):
            q_by_kp.setdefault(q["kp_id"], []).append(q)

    # ---------- 1. With-Answer 3-Layer Study Edition ----------
    w = [
        f"# {title}（2023 版教材思维导图精讲与题库 有答案版）",
        "",
        f"- **教材页码**：{pages}（2023 年版《习概》）",
        f"- **知识结构**：**{st['nodes']} 个核心目**，提炼 **{st['directory_judgments']} 条目录级定性金句**",
        f"- **配套题量**：共 **{st['total']} 题**（蕴瑜单选 **{st['single']} 题**、蕴瑜多选 **{st['multi']} 题**、2023 教材精编判断 **{st['tf']} 题**）",
        "",
        "---",
        "",
        "## 第一层：全章思维导图与目录定性金句",
        "",
        "### 1. 全章四节主线",
        "",
    ]
    for idx, line in enumerate(ov.get("chapter_thesis_lines", []), 1):
        w.append(f"{idx}. {line}")
    w.append("")
    w.append("### 2. 全章思维导图（基于 2023 教材目录逐层展开）")
    w.append("")
    w.append("```mermaid")
    w.append("mindmap")
    w.append(f'  root(("{mermaid_escape(title)}"))')
    for sec in ov.get("mindmap_tree", []):
        w.append(f'    {mermaid_escape(sec["title"])}')
        for child in sec.get("children", []):
            w.append(f'      {mermaid_escape(child["title"])}')
            for br in child.get("branches", []):
                w.append(f'        {mermaid_escape(br)}')
    w.append("```")
    w.append("")
    w.append("### 3. 全章核心定性金句速览（一主语一行，重点标红加粗）")
    w.append("")
    for dj in ov.get("directory_judgments", []):
        w.append(f"- **{dj['subject']}**（教材 {dj['page_ref']}）")
        for hat in dj.get("hats", []):
            w.append(f'  - 核心定位：<span style="color:#B83227">**{hat}**</span>')
        w.append(f"  - ✅ 记住：{dj['remember']}")
        if dj.get("dont_confuse"):
            w.append(f"  - ❌ 别混：{dj['dont_confuse']}")
        w.append("")

    w.append("---")
    w.append("")
    w.append("## 第二层与第三层：分目思维导图、分层重点精讲与随堂题库")
    w.append("")

    # ---------- 2. Blank Practice Edition ----------
    b = [
        f"# {title}（三层逻辑配套刷题卷 无答案版）",
        "",
        f"- **题量分布**：共 **{st['total']} 题**（单选 **{st['single']} 题**、多选 **{st['multi']} 题**、判断 **{st['tf']} 题**）",
        "- **使用说明**：按 2023 教材节与目顺序排布，题号与《有答案版》100% 一一对应。",
        "",
        "---",
        "",
    ]

    global_qno = 0
    for idx, node in enumerate(nodes, 1):
        nid = node["node_id"]
        nqs = q_by_node.get(nid, [])
        singles = [q for q in nqs if q["type"] == "single"]
        multis = [q for q in nqs if q["type"] == "multi"]
        tfs = [q for q in nqs if q["type"] == "tf"]

        w.append(f"### 【第 {idx} 目】{node['subsection_title']}（教材 {node['pages']}）")
        w.append("")
        w.append(f"- **所属节**：{node['section_title']}")
        w.append(f"- **本目角色**：{node['logic_role']}")
        w.append("")
        w.append("#### ① 本目思维导图")
        w.append("")
        w.extend(render_sub_mindmap_mermaid(node["sub_mindmap"]))
        w.append("")
        w.append("#### ② 分层重点精讲与 2023 教材原话")
        w.append("")

        for k_idx, kp in enumerate(node.get("knowledge_points", []), 1):
            kp_q_cnt = len(q_by_kp.get(kp["kp_id"], []))
            w.append(f"**{k_idx}. 【{kp.get('priority', '高频考点')}】{kp['kp_title']}**（{kp.get('logic_step', '')}，关联 {kp_q_cnt} 题）")
            w.append("")
            w.append(f"- 📍 **教材定位**：{kp['textbook_loc']}")
            for pt in kp.get("key_points", []):
                if isinstance(pt, dict):
                    w.append(f"- **【{pt['tag']}】** {render_red_bold(pt['text'])}")
                else:
                    w.append(f"- {render_red_bold(pt)}")
            w.append("")
            w.append(f"> **2023 教材原话**：{render_red_bold(kp['verbatim_quote'])}")
            w.append("")

        if node.get("confusion_pairs"):
            w.append("#### ③ 本目易混辨析（1 对 1 对照）")
            w.append("")
            for pair in node["confusion_pairs"]:
                w.append(f"- **【{pair['dimension']}】**")
                w.append(f"  - ✅ **{pair['left_term']}**：{pair['left_desc']}")
                w.append(f"  - ❌ **{pair['right_term']}**：{pair['right_desc']}")
            w.append("")

        w.append(f"#### ④ 本目随堂习题（单选 {len(singles)} 题，多选 {len(multis)} 题，判断 {len(tfs)} 题）")
        w.append("")

        b.append(f"## 【第 {idx} 目】{node['subsection_title']}（教材 {node['pages']}，共 {len(nqs)} 题）")
        b.append("")

        for part_label, part_list in [
            ("单选题（蕴瑜原生）", singles),
            ("多选题（蕴瑜原生）", multis),
            ("判断题（2023 教材精编）", tfs),
        ]:
            if not part_list:
                continue
            w.append(f"##### {part_label}")
            w.append("")
            b.append(f"### {part_label}")
            b.append("")
            for q in part_list:
                global_qno += 1
                fp = q.get("first_pass") or {}
                wrong_mark = " ⚠️【首刷错题】" if fp.get("was_wrong_2023") else ""
                src = f"{q['source_quiz']} 第{q['source_no']}题" if q.get("source_no") else q.get("source_quiz", "")
                w.append(f"**{global_qno}. {q['stem']}**{wrong_mark} `{src}`")
                b.append(f"**{global_qno}. {q['stem']}**")

                if q["type"] == "tf":
                    ans_text = "正确（√）" if q["answer"] == "T" else "错误（×）"
                    b.append("- （　）正确　　（　）错误")
                    w.append(f"> **参考答案：`{ans_text}`**（陷阱类型：{q.get('trap_type', '')}，{q.get('page_ref', '')}）")
                else:
                    for opt_k, opt_v in q["options"].items():
                        b.append(f"- {opt_k}. {opt_v}")
                        if opt_k in q["answer"]:
                            w.append(f"- **{opt_k}. {opt_v}** ✅")
                        else:
                            w.append(f"- {opt_k}. {opt_v}")
                    ans_line = f"> **正确答案（2023 教材标准）：`{q['answer']}`**"
                    if q.get("platform_answer") and q["platform_answer"] != q["answer"]:
                        ans_line += f"（⚠️ 原平台误设：`{q['platform_answer']}`）"
                    if fp.get("was_wrong_2023") and fp.get("user_selected"):
                        ans_line += f"（首刷误选：`{fp['user_selected']}`）"
                    w.append(ans_line)

                if q.get("verbatim_ref"):
                    v_status = q.get("verbatim_status", "教材原话")
                    v_page = q.get("page_ref", "")
                    w.append(f"> - **【{v_status} {v_page}】**：{render_red_bold(q['verbatim_ref'])}")
                if q.get("errata_note"):
                    w.append(f"> - **【平台勘误】**：{q['errata_note']}")
                if q.get("legacy_note"):
                    w.append(f"> - **【2023 双轨提示】**：{q['legacy_note']}")
                w.append(f"> - **答题解析**：{q['explanation']}")
                w.append("")
                b.append("")

        w.append("---")
        w.append("")
        b.append("---")
        b.append("")

    EXPORT_ANS.mkdir(parents=True, exist_ok=True)
    EXPORT_BLANK.mkdir(parents=True, exist_ok=True)
    safe_name = title.replace(" ", "_")
    ans_file = EXPORT_ANS / f"{cid}_{safe_name}_三层精讲与题库（有答案）.md"
    blank_file = EXPORT_BLANK / f"{cid}_{safe_name}_刷题卷（无答案）.md"
    ans_file.write_text("\n".join(w).strip() + "\n", encoding="utf-8")
    blank_file.write_text("\n".join(b).strip() + "\n", encoding="utf-8")
    print(f"[EXPORTED] {ans_file}")
    print(f"[EXPORTED] {blank_file}")


def main():
    files = sorted(CHAPTERS_DIR.glob("ch??.json"))
    ans_all = []
    blank_all = []
    nav_ans = []
    nav_blank = []
    tot_q = tot_s = tot_m = tot_tf = tot_nodes = 0

    for f in files:
        export_chapter(f)
        data = json.loads(f.read_text(encoding="utf-8"))
        cid = data["chapter_id"]
        title = data["title"]
        st = data["stats"]
        safe_name = title.replace(" ", "_")
        ans_fname = f"{cid}_{safe_name}_三层精讲与题库（有答案）.md"
        blank_fname = f"{cid}_{safe_name}_刷题卷（无答案）.md"
        ans_all.append((EXPORT_ANS / ans_fname).read_text(encoding="utf-8"))
        blank_all.append((EXPORT_BLANK / blank_fname).read_text(encoding="utf-8"))
        nav_ans.append(
            f"- [{ans_fname}](./01_有答案_三层精讲与题库版/{ans_fname})（{st['nodes']} 个目，共 {st['total']} 题：单选 {st['single']}、多选 {st['multi']}、判断 {st['tf']}）"
        )
        nav_blank.append(f"- [{blank_fname}](./02_无答案_纯粹刷题卷/{blank_fname})")
        tot_q += st["total"]
        tot_s += st["single"]
        tot_m += st["multi"]
        tot_tf += st["tf"]
        tot_nodes += st["nodes"]

    (EXPORT_ANS / "99_全书18章合集_三层精讲与题库（有答案）.md").write_text("\n\n".join(ans_all), encoding="utf-8")
    (EXPORT_BLANK / "99_全书18章合集_刷题卷（无答案）.md").write_text("\n\n".join(blank_all), encoding="utf-8")

    readme = [
        "# 习概 2023 版 期末满分知识库与题库（全书 18 章完整导出）",
        "",
        f"- **全书覆盖**：导论至第十七章共 **18 章**、**{tot_nodes} 个核心目**",
        f"- **总题量**：共 **{tot_q} 题**（蕴瑜单选 **{tot_s} 题**、蕴瑜多选 **{tot_m} 题**、2023 教材精编判断 **{tot_tf} 题**）",
        "- **严格标准**：以 2023 版教材为唯一判准，全部知识点附精确段落定位、100% 教材原话与红字重点标注，每道题均附教材原话依据与双轨勘误提示。",
        "",
        "## 一、有答案版（三层导图精讲、教材原话与解析）",
        "",
        *nav_ans,
        "- [99_全书18章合集_三层精讲与题库（有答案）.md](./01_有答案_三层精讲与题库版/99_全书18章合集_三层精讲与题库（有答案）.md)",
        "",
        "## 二、无答案版（纯粹刷题卷，题号与有答案版 100% 对应）",
        "",
        *nav_blank,
        "- [99_全书18章合集_刷题卷（无答案）.md](./02_无答案_纯粹刷题卷/99_全书18章合集_刷题卷（无答案）.md)",
        "",
    ]
    (ROOT / "exports" / "README.md").write_text("\n".join(readme), encoding="utf-8")
    print(f"\n[EXPORT SUMMARY] 18 chapters exported! Total: {tot_q} qs (single={tot_s}, multi={tot_m}, tf={tot_tf}), {tot_nodes} nodes.")


if __name__ == "__main__":
    main()
