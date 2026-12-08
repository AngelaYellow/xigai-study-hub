import json
import os
import re
from collections import defaultdict

BRAIN_MASTER = r"C:\Users\Angela\.gemini\antigravity-cli\brain\7c1c08fb-4a20-4386-ad79-c14df9863f8b\scratch\master_questions.json"
OUT_ROOT = r"D:\Works\Junior\习概\xigai-study-hub"
CONTENT_DIR = os.path.join(OUT_ROOT, "content")
os.makedirs(CONTENT_DIR, exist_ok=True)
os.makedirs(os.path.join(CONTENT_DIR, "chapters"), exist_ok=True)

CHAPTERS_META = [
    {"id": "ch00", "num": 0, "short": "导论", "title": "导论", "pages": "P1–13", "book_file": "00_导论.md"},
    {"id": "ch01", "num": 1, "short": "第一章", "title": "新时代坚持和发展中国特色社会主义", "pages": "P14–34", "book_file": "01_第一章_新时代坚持和发展中国特色社会主义.md"},
    {"id": "ch02", "num": 2, "short": "第二章", "title": "以中国式现代化全面推进中华民族伟大复兴", "pages": "P35–55", "book_file": "02_第二章_以中国式现代化全面推进中华民族伟大复兴.md"},
    {"id": "ch03", "num": 3, "short": "第三章", "title": "坚持党的全面领导", "pages": "P56–73", "book_file": "03_第三章_坚持党的全面领导.md"},
    {"id": "ch04", "num": 4, "short": "第四章", "title": "坚持以人民为中心", "pages": "P74–90", "book_file": "04_第四章_坚持以人民为中心.md"},
    {"id": "ch05", "num": 5, "short": "第五章", "title": "全面深化改革开放", "pages": "P91–110", "book_file": "05_第五章_全面深化改革开放.md"},
    {"id": "ch06", "num": 6, "short": "第六章", "title": "推动高质量发展", "pages": "P111–138", "book_file": "06_第六章_推动高质量发展.md"},
    {"id": "ch07", "num": 7, "short": "第七章", "title": "社会主义现代化建设的教育、科技、人才战略", "pages": "P139–156", "book_file": "07_第七章_社会主义现代化建设的教育、科技、人才战略.md"},
    {"id": "ch08", "num": 8, "short": "第八章", "title": "发展全过程人民民主", "pages": "P157–180", "book_file": "08_第八章_发展全过程人民民主.md"},
    {"id": "ch09", "num": 9, "short": "第九章", "title": "全面依法治国", "pages": "P181–199", "book_file": "09_第九章_全面依法治国.md"},
    {"id": "ch10", "num": 10, "short": "第十章", "title": "建设社会主义文化强国", "pages": "P200–223", "book_file": "10_第十章_建设社会主义文化强国.md"},
    {"id": "ch11", "num": 11, "short": "第十一章", "title": "以保障和改善民生为重点加强社会建设", "pages": "P224–240", "book_file": "11_第十一章_以保障和改善民生为重点加强社会建设.md"},
    {"id": "ch12", "num": 12, "short": "第十二章", "title": "建设社会主义生态文明", "pages": "P241–258", "book_file": "12_第十二章_建设社会主义生态文明.md"},
    {"id": "ch13", "num": 13, "short": "第十三章", "title": "维护和塑造国家安全", "pages": "P259–276", "book_file": "13_第十三章_维护和塑造国家安全.md"},
    {"id": "ch14", "num": 14, "short": "第十四章", "title": "建设巩固国防和强大人民军队", "pages": "P277–295", "book_file": "14_第十四章_建设巩固国防和强大人民军队.md"},
    {"id": "ch15", "num": 15, "short": "第十五章", "title": "坚持“一国两制”和推进祖国完全统一", "pages": "P296–314", "book_file": "15_第十五章_坚持“一国两制”和推进祖国完全统一.md"},
    {"id": "ch16", "num": 16, "short": "第十六章", "title": "中国特色大国外交和推动构建人类命运共同体", "pages": "P315–337", "book_file": "16_第十六章_中国特色大国外交和推动构建人类命运共同体.md"},
    {"id": "ch17", "num": 17, "short": "第十七章", "title": "全面从严治党", "pages": "P338–361", "book_file": "17_第十七章_全面从严治党.md"},
]

NAME_TO_ID = {}
for m in CHAPTERS_META:
    full = m["title"] if m["num"] == 0 else f"{m['short']} {m['title']}"
    NAME_TO_ID[full] = m["id"]

# 1. Cross-chapter rerouting to 2023 textbook chapter
REROUTE_CHAPTER = {
    "ch06_s05": "ch10",  # 国际传播能力建设 -> 第十章 建设社会主义文化强国
    "ch09_s22": "ch08",  # 社会主义民主政治的本质特征 -> 第八章 发展全过程人民民主
}

# 2. Verified text / option / official-answer fixes (strictly 2023 textbook as primary standard)
TEXT_AND_ANS_FIXES = {
    "ch01_m07": {
        "opt_replace": {"D": ("全面以严治党", "全面从严治党")},
        "errata_type": "typo",
        "errata_note": "原平台 D 项将“全面从严治党”误录为“全面以严治党”，已校勘修正。",
    },
    "ch02_m09": {
        "stem_replace": [("8万个贫困村", "12.8万个贫困村")],
        "errata_type": "number_truncated",
        "errata_note": "原平台导题正则误删小数前缀，将“12.8万个贫困村”截断为“8万个贫困村”，已按 2023 教材 P39 还原。",
    },
    "ch04_m02": {
        "stem_replace": [("除贫困", "消除贫困")],
        "errata_type": "typo",
        "errata_note": "原平台题干首字漏“消”，已补全为“消除贫困”。",
    },
    "ch05_s05": {
        "stem_replace": [("进一步这场伟大觉醒", "进一步将这场伟大觉醒")],
        "errata_type": "typo",
        "errata_note": "补全抽取漏字“将”。",
    },
    "ch05_s07": {
        "stem_replace": [("压缩幅度逾5%", "压缩幅度逾64.5%")],
        "errata_type": "number_truncated",
        "errata_note": "原平台导题误删“64.”，将“逾64.5%”截断为“逾5%”，已还原。",
    },
    "ch06_s02": {
        "opt_replace": {"A": (",以发展先进制造业为主体", "以发展先进制造业为主体")},
        "errata_type": "typo",
        "errata_note": "去除原平台 A 项开头多余逗号。",
    },
    "ch06_s05": {
        "opt_replace": {"B": ("深人人心", "深入人心")},
        "errata_type": "typo",
        "errata_note": "原平台在第六章课堂测验错置此题（属第十章文化强国），且 B 项“深人人心”应为“深入人心”，已归位并校勘。",
    },
    "ch06_s08": {
        "stem_replace": [("党提乡村兴战,习近平同志为核心的党中央", "党的十九大提出实施乡村振兴战略，是以习近平同志为核心的党中央")],
        "errata_type": "typo",
        "errata_note": "原平台题干首句严重脱字（“党提乡村兴战”），已还原真题原句。",
    },
    "ch06_s46": {
        "stem_replace": [("见证空化", "见证变化")],
        "errata_type": "typo",
        "errata_note": "原平台错别字“见证空化”已修正为“见证变化”。",
    },
    "ch06_m02": {
        "stem_replace": [
            ("经济新一轮科技革命和产业变革新机遇的战略选择", "发展数字经济是把握新一轮科技革命和产业变革新机遇的战略选择"),
            ("近4万亿美元", "近5.4万亿美元"),
            ("同比增长 6%", "同比增长9.6%"),
        ],
        "errata_type": "number_truncated",
        "errata_note": "原平台题干缺主谓语，且将“5.4万亿美元、9.6%”误删小数前缀为“4万亿美元、6%”，已按 2022 真题原文还原。",
    },
    "ch06_m04": {
        "stem_replace": [("从小大从到强,不发展壮大.截至2017底", "从小到大、从弱到强，不断发展壮大。截至2017年底"), ("注册资165万亿元", "注册资本165万亿元")],
        "opt_replace": {"B": ("实中民族伟大复兴", "实现中华民族伟大复兴")},
        "errata_type": "typo",
        "errata_note": "原平台题干与 B 项多处严重脱字，已按真题原文修复。",
    },
    "ch06_m23": {
        "opt_replace": {"C": ("大大推动", "大力推动")},
        "errata_type": "typo",
        "errata_note": "原平台 C 项错别字“大大推动”已修正为“大力推动”。",
    },
    "ch08_s02": {
        "stem_replace": [("深人参与", "深入参与")],
        "errata_type": "typo",
        "errata_note": "原平台错别字“深人”已修正为“深入”。",
    },
    "ch08_s10": {
        "opt_replace": {"C": ("名党合作", "多党合作")},
        "errata_type": "typo",
        "errata_note": "原平台 C 项错别字“名党合作”已修正为“多党合作”。",
    },
    "ch08_s13": {
        "stem_replace": [("全面阐释深刻全过程人民民主内涵", "全面深刻阐释全过程人民民主内涵")],
        "errata_type": "typo",
        "errata_note": "原平台题干语序倒装（“阐释深刻”）已顺畅化。",
    },
    "ch08_s15": {
        "stem_replace": [("发展与中国特色社会主义光辉实践", "发展于中国特色社会主义光辉实践")],
        "errata_type": "typo",
        "errata_note": "原平台错别字“发展与”已修正为“发展于”。",
    },
    "ch08_m01": {
        "stem_replace": [("郑重写人", "郑重写入")],
        "opt_replace": {"A": ("铸中华民族共同体意识", "铸牢中华民族共同体意识")},
        "errata_type": "typo",
        "errata_note": "原平台题干“写人”修正为“写入”，正确项 A 补全漏字“铸牢”。",
    },
    "ch08_m27": {
        "stem_replace": [("浙江省义务市", "浙江省义乌市")],
        "errata_type": "typo",
        "errata_note": "原平台地名错别字“义务市”已修正为“义乌市”。",
    },
    "ch08_m36": {
        "stem_replace": [("用米解决", "用来解决")],
        "errata_type": "typo",
        "errata_note": "原平台错别字“用米”已修正为“用来”。",
    },
    "ch08_m38": {
        "opt_replace": {"B": ("中国共产党领导的政治协商制度", "中国共产党领导的多党合作和政治协商制度")},
        "errata_type": "typo",
        "errata_note": "原平台 B 项漏词，已按 2023 教材补全规范全称“多党合作和政治协商制度”。",
    },
    "ch09_m06": {
        "stem_replace": [("( )发挥和在法治社会建设中的积极作用", "发挥( )在法治社会建设中的积极作用")],
        "errata_type": "typo",
        "errata_note": "原平台挖空语序错乱残留“和”字，已修正通顺。",
    },
    "ch09_m16": {
        "stem_replace": [("纳入法制轨道", "纳入法治轨道")],
        "errata_type": "legacy_and_typo",
        "errata_note": "原平台误作“法制轨道”，2023 教材严格区分法制与法治，规范表述为“法治轨道”；教材进一步展开为重要、新兴、民生、涉外四领域。",
    },
    "ch10_m17": {
        "stem_replace": [("\n时代精神", ""), (" 时代精神", "")],
        "opt_replace": {"B": ("以改革创新为核心的", "以改革创新为核心的时代精神")},
        "errata_type": "option_split",
        "errata_note": "原平台将 B 项末尾“时代精神”错位切到题干末尾，已拼回 B 项。",
    },
    "ch10_m24": {
        "opt_replace": {"C": ("便当代中国价值观念", "使当代中国价值观念")},
        "errata_type": "typo",
        "errata_note": "原平台 C 项错别字“便”已修正为“使”。",
    },
    "ch10_m25": {
        "opt_replace": {"A": ("课学习交流", "")},
        "errata_type": "watermark",
        "errata_note": "已清除原平台 A 项混入的外部抓取水印“课学习交流”。",
    },
    "ch11_s06": {
        "stem_replace": [("最终一公里", "最后一公里")],
        "errata_type": "typo",
        "errata_note": "原平台错词“最终一公里”已按 2023 教材 P239 修正为“最后一公里”。",
    },
    "ch11_s08": {
        "opt_replace": {"B": ("完善适社会治理", "完善社会治理"), "D": ("中国特色社会主义法社课学习交流", "中国特色社会主义法治体系")},
        "errata_type": "watermark",
        "errata_note": "原平台 B 项多“适”字，D 项残缺并混入水印“课学习交流”，已校勘清洁。",
    },
    "ch11_s12": {
        "stem_replace": [("\n生产", "")],
        "add_option": {"D": "生产"},
        "errata_type": "option_split",
        "errata_note": "原平台将干扰项 D“生产”错位拼入题干第二行，已还原为标准 D 项。",
    },
    "ch12_s11": {
        "stem_replace": [("选聘了2万名生态护林员", "选聘了110.2万名生态护林员")],
        "errata_type": "number_truncated",
        "errata_note": "原平台导题误删“110.”，将“110.2万名”截断为“2万名”，已按 2022 真题原文还原。",
    },
    "ch12_m04": {
        "stem_replace": [("增强全面(", "增强全民(")],
        "errata_type": "typo",
        "errata_note": "原平台错别字“全面”已按 2023 教材修正为“全民”。",
    },
    "ch12_m10": {
        "stem_replace": [("其中一系基本方略", "其中一条基本方略")],
        "errata_type": "typo",
        "errata_note": "原平台错别字“一系”已修正为“一条”。",
    },
    "ch12_m21": {
        "stem_replace": [
            ("PM5", "PM2.5"),
            ("年均浓度下降1%", "年均浓度下降23.1%"),
            ("这一比例达到7%", "这一比例达到86.7%"),
            ("同比下降4%", "同比下降11.4%"),
        ],
        "errata_type": "number_truncated",
        "errata_note": "原平台导题正则误删 5 处整数+小数点（PM2.5、23.1%、86.7%、11.4%），已按 2021 真题原文完整还原。",
    },
    "ch12_m24": {
        "stem_replace": [("安全南返海亚洲象群", "安全南返。亚洲象群")],
        "opt_replace": {"B": ("自然保护地系", "自然保护地体系")},
        "errata_type": "typo",
        "errata_note": "原平台题干错字“海”与 B 项漏字“体系”已修正。",
    },
    "ch13_s03": {
        "stem_replace": [("由55%上升至 62%", "由87.55%上升至98.62%")],
        "errata_type": "number_truncated",
        "errata_note": "原平台导题误删“87.”与“98.”，已还原为权威统计数据“由87.55%上升至98.62%”。",
    },
    "ch13_m04": {
        "opt_replace": {
            "A": ("风险防控协同控制", "风险防控协同机制"),
            "D": ("决策风险研判机制", "决策风险评估机制"),
        },
        "errata_type": "platform_trap_fixed",
        "errata_note": "【高危平台坑题】2023 教材 P275 原话为“风险研判机制、决策风险评估机制、风险防控协同机制、风险防控责任机制”。原平台把 A 错打成“协同控制”、D 错打成“决策风险研判机制”却仍设 ABCD，导致按课本排错的考生失分；现已将 A/D 修正为 2023 教材规范原话。",
    },
    "ch14_s05": {
        "stem_replace": [("\n有本领.有胆略.有灵魂.有斗志", "")],
        "add_option": {"D": "有本领、有胆略、有灵魂、有斗志"},
        "errata_type": "option_split",
        "errata_note": "原平台将第 4 选项误拼至题干第二行，已还原为 D 项。",
    },
    "ch14_s15": {
        "opt_replace": {"B": ("武装装备", "武器装备")},
        "errata_type": "typo",
        "errata_note": "原平台干扰项 B 错别字“武装装备”已修正为“武器装备”。",
    },
    "ch14_m14": {
        "stem_replace": [("2014年4月", "2014年11月")],
        "errata_type": "typo",
        "errata_note": "原平台题干写作“2014年4月”，实为古田全军政工会后的 2014 年 11 月，已校勘修正。",
    },
    "ch15_s01": {
        "stem_replace": [("实现全国统一", "实现祖国完全统一")],
        "errata_type": "typo",
        "errata_note": "原平台漏错字“全国统一”已还原为真题及教材规范表述“祖国完全统一”。",
    },
    "ch15_m02": {
        "stem_replace": [("一项重度", "一项重要制度"), ("第十一次会时", "第十一次会晤时")],
        "errata_type": "typo",
        "errata_note": "原平台脱字“重度”“会时”已还原为“重要制度”“会晤时”。",
    },
    "ch15_m06": {
        "stem_replace": [("按照这一伟大构想,和香港", "按照这一伟大构想，香港")],
        "errata_type": "typo",
        "errata_note": "去除原平台题干多余“和”字。",
    },
    "ch16_s18": {
        "stem_replace": [("以为()目标", "以()为目标")],
        "errata_type": "typo",
        "errata_note": "原平台题干语序颠倒（“以为()目标”）已修正；另 2023 教材已将“人与自然和谐相处”更新为“和谐共生”。",
    },
    "ch16_m12": {
        "opt_replace": {"D": ("现实中国发展目标", "实现中国发展目标")},
        "errata_type": "typo",
        "errata_note": "原平台 D 项错别字“现实”已修正为“实现”。",
    },
    "ch16_m21": {
        "opt_replace": {"B": ("领士完整", "领土完整")},
        "errata_type": "typo",
        "errata_note": "原平台 B 项错别字“领士”已修正为“领土”。",
    },
    "ch16_m23": {
        "override_answer": "AC",
        "errata_type": "official_answer_wrong",
        "errata_note": "【官方答案勘误】原著、十九大报告及 2023 教材 P328 严格表述为“各国相互联系、相互依存的程度空前加深/日益加深”，不含“相互合作、相互促进”。2023 教材标准答案应为 AC（原蕴瑜平台误设为全选 ABCD，双轨提示防机考原题踩坑）。",
    },
    "ch16_m28": {
        "stem_replace": [("新形式", "新形势")],
        "errata_type": "typo",
        "errata_note": "原平台题干错别字“新形式”已修正为“新形势”。",
    },
    "ch17_m16": {
        "stem_replace": [("主线是加强党的长期().", "新时代党的建设的主线是加强党的( ).")],
        "errata_type": "platform_trap_fixed",
        "errata_note": "【题干挖空语病修正】2023 教材 P341 原话为“以加强党的长期执政能力建设、先进性和纯洁性建设为主线”，原平台将“长期”放在括号外造成语病并诱导只选 C，现已修正题干并保留主线三要素 ABC。",
    },
}

# 3. Dual-track legacy / pre-2023 textbook notes
LEGACY_NOTES = {
    "ch00_m02": ("沿用 2021 旧版《毛中特》“创立的社会历史条件(3条)”口径；2023 教材《导论》已修订为“创立的时代背景(5条)”。", False),
    "ch01_m02": ("题干引用十九大报告含“日益走近世界舞台中央”；2023 教材第一章已删去该半句，保留“是我国不断为人类作出更大贡献的时代”。", False),
    "ch02_s06": ("题干设问词作“本质特征”；2023 教材第二章称全体人民共同富裕为中国式现代化区别于西方的“显著标志”或“重要特征”。", False),
    "ch03_m01": ("选项 D 沿用十九大旧提法“幸福所系”；2023 教材第三章已统一更新为“利益所系、命运所系”。", False),
    "ch05_m07": ("选项 B 将全面深化改革总目标“完善和发展”混写为十九届四中全会主题“坚持和完善”；2023 教材规范总目标为“完善和发展中国特色社会主义制度、推进国家治理体系和治理能力现代化”。", False),
    "ch06_m20": ("选项 B“更加注重共同富裕问题”在 2023 教材第六章中归于“从根本宗旨把握”下，不再单列为并列第 4 项（教材保留根本宗旨、问题导向、忧患意识三点并列）。", False),
    "ch06_m39": ("选项 A、B 残留十八届三中全会旧口径（仅将所有制称为基本经济制度）；2023 教材已统一采用“所有制+分配制度+社会主义市场经济体制”三合一新概括。", False),
    "ch06_m40": ("选项 A 沿用旧称“外商独资经济”；2023 教材第六章已扩充更新为“港澳台投资经济、外商投资经济”。", False),
    "ch07_m01": ("选项 B“顺利开启新征程”系 2020 年时态；2023 教材已更新为“我国已进入全面建设社会主义现代化国家新征程”。", False),
    "ch08_s12": ("沿用 2019 年中央政协工作会议旧口径“服务实现‘两个一百年’奋斗目标”；2023 教材已进入实现第二个百年奋斗目标新征程，新考题请注意时态区分。", False),
    "ch08_m17": ("沿用 2019 年十九届四中全会原文（未完成态“实现‘两个一百年’奋斗目标”）；2023 教材已不再使用未完成态。", False),
    "ch08_s24": ("【双轨精准区分】2019 年 11 月在上海虹桥街道首次提出的是“人民民主是一种全过程的民主”（理念源头，平台判 C）；完整写出“全过程人民民主”六字是在 2021 年 7 月七一讲话。遇到判断题务必看清措辞！", False),
    "ch09_m16": ("二十大报告作“重点领域、新兴领域、涉外领域”；2023 教材第九章展开为“重要领域、新兴领域、民生领域、涉外领域”。", False),
    "ch10_s06": ("【旧教材遗留】2023 版《习概》第十章已整段删除“社会主义核心价值体系”及其与核心价值观对比模块，本题源自旧版《毛中特》题库。", True),
    "ch10_m08": ("【旧教材遗留】2023 版《习概》第十章已整段删除“社会主义核心价值体系”模块，本题源自旧版《毛中特》题库。", True),
    "ch10_m12": ("【旧教材遗留】2023 版《习概》第十章已整段删除“社会主义核心价值体系”模块，本题源自旧版《毛中特》题库。", True),
    "ch10_m14": ("【旧教材遗留】2023 版《习概》第十章已整段删除“社会主义核心价值体系”模块，本题源自旧版《毛中特》题库。", True),
    "ch10_m17": ("【旧教材遗留】2023 版《习概》第十章已整段删除“社会主义核心价值体系”模块，本题源自旧版《毛中特》题库。", True),
    "ch10_m18": ("【旧教材遗留】2023 版《习概》第十章已整段删除“社会主义核心价值体系”模块，本题源自旧版《毛中特》题库。", True),
    "ch10_s10": ("沿用旧《毛中特》“培养高度的文化自信”；2023 教材第十章统一表述为“坚定中国特色社会主义文化自信”。", False),
    "ch10_m09": ("沿用旧《毛中特》四条并列目题结构；2023 教材已重构章节结构。", False),
    "ch10_m25": ("沿用旧口径“四个故事、四个大国形象”；2023 教材已更新为“中国故事、中国共产党故事、我们正在经历的新时代故事”及“可信、可爱、可敬的中国形象”。", False),
    "ch11_s15": ("题干沿用 2021 年旧词“三次分配…基础性制度安排”；2023 教材第十一章已规范为“第三次分配协调配套的制度体系”。", False),
    "ch11_m08": ("2023 教材已将“教育强国”独立调整至第七章，第十一章第二节四目为分配、就业、社保、健康中国（但第一节仍明确教育属民生重点）。", False),
    "ch11_m11": ("【旧版抠字眼提醒】本题排除 A“治理能力的现代化”系严格照搬 2018 版《毛中特》三联词原句（合理化、科学化、民主化），2023 教材已删除该句，改为“社会化、法治化、智能化、专业化”。", False),
    "ch12_m10": ("题干“四个一”为 2018 年口径；2023 教材第十二章已扩充为六个“纳入”（新增中国式现代化本质要求、美丽中国强国目标）。", False),
    "ch13_s02": ("干扰项 B 沿用旧版“军事、文化、社会安全”；2023 教材 P262 已新增“科技”，现规范为“以军事、科技、文化、社会安全为保障”。", False),
    "ch14_s03": ("题干限定十九大报告故答“新时代党的强军思想”；2023 教材已统一规范为“习近平强军思想”。", False),
    "ch14_s09": ("仅含 2035 与本世纪中叶两步；2023 教材 P284 已新增“2027 年实现建军一百年奋斗目标”，构成新“三步走”。", False),
    "ch14_s11": ("源自 2019《学习纲要》“军爱民、民拥军”；2023 教材 P295 相应位置写作“拥政爱民、拥军优属”。", False),
    "ch14_m01": ("沿用十九大“四个坚持（含科技兴军）”；2023 教材 P288 已升级为“五个坚持”：政治建军、改革强军、科技强军、人才强军、依法治军。", False),
    "ch14_m08": ("题干沿用旧词“科技兴军战略”；2023 教材 P289 已统一更新为“科技强军战略”。", False),
    "ch16_s03": ("题干写“全球治理体系变革”；2023 教材 P315与P319 统一写作“改革”。", False),
    "ch16_s17": ("源自旧《毛中特》“把国家主权和安全放在第一位”；2023 教材 P322 侧重强调“根据事情本身的是非曲直决定自己的立场和政策”。", False),
    "ch16_s18": ("旧版写作“人与自然和谐相处”；2023 教材 P329 已统一更新为“人与自然和谐共生”。", False),
    "ch16_s21": ("【高频易混更新】旧版将“和平合作、开放包容、互学互鉴、互利共赢”称为一带一路“秉持的理念”；2023 教材 P334 已明确“理念”是开放、绿色、廉洁理念，这 16 字现统一称为“丝路精神”！", False),
    "ch16_m10": ("源自旧版“信息技术、生物技术”；2023 教材 P317 已更新为人工智能、大数据、量子技术、基因工程等新一轮前沿科技。", False),
    "ch16_m16": ("【重要口径更新】旧版写“不冲突、不对抗、相互尊重、合作共赢”；2023 教材 P324 已更新为构建“和平共处、总体稳定、均衡发展”的大国关系格局，中美相处三原则为“相互尊重、和平共处、合作共赢”。", False),
    "ch16_m19": ("源自旧版“平等相待、互商互谅、互学互鉴”；2023 教材 P329 改写为“对话不对抗、结伴不结盟”。", False),
    "ch16_m22": ("源自 2014 讲话三项原话（自身国情、社会制度、文化传统，不含国际形势）；2023 教材 P322 同时强调“根据时代发展潮流和我国根本利益”。", False),
    "ch17_s05": ("选项 C 沿用十九大“坚持党中央权威”；2023 教材 P344 写作“维护党中央权威”。", False),
    "ch17_s11": ("同上，2023 教材 P344 规范表述为“维护党中央权威和集中统一领导”。", False),
    "ch17_m08": ("选项 A“尚未得到根本解决”系 2017 年十九大历史背景原话；2023 教材已表述为“管党治党宽松软状况得到根本扭转”。", False),
}

def clean_punctuation(text):
    # Replace platform-imported ASCII dots used as Chinese enumeration commas carefully when between CJK chars
    text = re.sub(r"([\u4e00-\u9fff])\.(?=[\u4e00-\u9fff])", r"\1、", text)
    text = re.sub(r"^\s*[\(（][^\)）]*?(单选题|多选题)[\)）]\s*", "", text).strip()
    return text

def main():
    raw_qs = json.load(open(BRAIN_MASTER, encoding="utf-8"))
    cleaned_qs = []
    errata_list = []
    seed_first_pass = []

    by_ch_counts = defaultdict(lambda: {"total": 0, "single": 0, "multi": 0, "first_pass_wrong": 0, "legacy_count": 0, "errata_count": 0})

    for q in raw_qs:
        qid = q["q_id"]
        orig_ch_id = NAME_TO_ID[q["chapter"]]
        ch_id = REROUTE_CHAPTER.get(qid, orig_ch_id)

        raw_stem = q["stem"]
        raw_opts = dict(q["options"])
        raw_ans = q["answer_letters"]

        stem = raw_stem
        opts = {k: str(v).strip() for k, v in raw_opts.items() if str(v).strip()}
        ans = raw_ans

        fix = TEXT_AND_ANS_FIXES.get(qid)
        errata_type = None
        errata_note = None
        platform_ans = None

        if fix:
            for old, new in fix.get("stem_replace", []):
                stem = stem.replace(old, new)
            for k, (old, new) in fix.get("opt_replace", {}).items():
                if k in opts:
                    opts[k] = opts[k].replace(old, new).strip()
            for k, val in fix.get("add_option", {}).items():
                opts[k] = val
            if "override_answer" in fix:
                platform_ans = raw_ans
                ans = fix["override_answer"]
            errata_type = fix["errata_type"]
            errata_note = fix["errata_note"]

        # Clean stem prefix & CJK dot typos cleanly
        stem_clean = clean_punctuation(stem)
        opts_clean = {k: re.sub(r"([\u4e00-\u9fff])\.(?=[\u4e00-\u9fff])", r"\1、", v) for k, v in sorted(opts.items())}

        legacy_info = LEGACY_NOTES.get(qid)
        legacy_note = legacy_info[0] if legacy_info else None
        is_legacy_removed = legacy_info[1] if legacy_info else False

        was_wrong_platform = bool(q.get("was_wrong"))
        # For ch16_m23, user's AC was actually RIGHT per 2023 textbook, though platform marked it wrong!
        user_sel = q.get("user_selected", "")
        was_wrong_2023 = was_wrong_platform
        if qid == "ch16_m23" and user_sel == "AC":
            was_wrong_2023 = False

        item = {
            "id": qid,
            "chapter_id": ch_id,
            "original_chapter_id": orig_ch_id,
            "rerouted": ch_id != orig_ch_id,
            "type": "single" if q["question_type"] == "单选题" else "multi",
            "source": "yunyu",
            "source_quiz": q.get("quiz_name", ""),
            "source_no": q.get("quiz_question_no"),
            "stem": stem_clean,
            "options": opts_clean,
            "answer": ans,
            "platform_answer": platform_ans,
            "raw_platform_stem": raw_stem if fix else None,
            "errata_type": errata_type,
            "errata_note": errata_note,
            "legacy_note": legacy_note,
            "is_legacy_removed": is_legacy_removed,
            "first_pass": {
                "user_selected": user_sel,
                "was_wrong_platform": was_wrong_platform,
                "was_wrong_2023": was_wrong_2023,
            },
        }
        cleaned_qs.append(item)

        if errata_type or legacy_note or ch_id != orig_ch_id:
            errata_list.append({
                "id": qid,
                "chapter_id": ch_id,
                "source_quiz": q.get("quiz_name", ""),
                "source_no": q.get("quiz_question_no"),
                "rerouted_from": orig_ch_id if ch_id != orig_ch_id else None,
                "errata_type": errata_type,
                "errata_note": errata_note,
                "legacy_note": legacy_note,
                "is_legacy_removed": is_legacy_removed,
                "answer_2023": ans,
                "platform_answer": platform_ans or raw_ans,
            })

        seed_first_pass.append({
            "question_id": qid,
            "chapter_id": ch_id,
            "type": item["type"],
            "user_selected": user_sel,
            "is_correct": not was_wrong_2023,
            "was_wrong_platform": was_wrong_platform,
        })

        st = by_ch_counts[ch_id]
        st["total"] += 1
        st["single" if item["type"] == "single" else "multi"] += 1
        if was_wrong_2023:
            st["first_pass_wrong"] += 1
        if legacy_note:
            st["legacy_count"] += 1
        if errata_type:
            st["errata_count"] += 1

    # Save outputs
    with open(os.path.join(CONTENT_DIR, "clean_bank_575.json"), "w", encoding="utf-8") as f:
        json.dump(cleaned_qs, f, ensure_ascii=False, indent=2)

    with open(os.path.join(CONTENT_DIR, "errata_2023.json"), "w", encoding="utf-8") as f:
        json.dump(errata_list, f, ensure_ascii=False, indent=2)

    with open(os.path.join(CONTENT_DIR, "seed_first_pass.json"), "w", encoding="utf-8") as f:
        json.dump(seed_first_pass, f, ensure_ascii=False, indent=2)

    manifest = []
    for m in CHAPTERS_META:
        st = by_ch_counts[m["id"]]
        entry = {
            **m,
            "yunyu_total": st["total"],
            "yunyu_single": st["single"],
            "yunyu_multi": st["multi"],
            "first_pass_wrong": st["first_pass_wrong"],
            "first_pass_error_rate": round(st["first_pass_wrong"] / st["total"] * 100, 1) if st["total"] else 0.0,
            "legacy_count": st["legacy_count"],
            "errata_count": st["errata_count"],
            "structured_ready": True,
        }
        manifest.append(entry)

    with open(os.path.join(CONTENT_DIR, "chapters_manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)

    print(f"Cleaned 575 questions saved -> {CONTENT_DIR}\\clean_bank_575.json")
    print(f"Total errata/legacy/rerouted entries: {len(errata_list)}")
    print(f"Chapter 08 count (incl. rerouted ch09_s22): {by_ch_counts['ch08']}")
    print(f"Chapter 10 count (incl. rerouted ch06_s05): {by_ch_counts['ch10']}")
    total_w = sum(1 for s in seed_first_pass if not s["is_correct"])
    print(f"Seed first pass total: {len(seed_first_pass)} | 2023-adjusted wrongs: {total_w} (ch16_m23 exonerated!)")

if __name__ == "__main__":
    main()
