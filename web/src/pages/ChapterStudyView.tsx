import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  EyeOff,
  ListChecks,
  MapPin,
  Network,
  PlayCircle,
  Scale,
} from 'lucide-react';
import type { ChapterDetail, KnowledgeNode, QuestionProgress, StudyBookmark, StudyQuestion } from '../types';
import { ClozeText } from '../components/ClozeText';
import { MindMapCanvas, type MindMapBranch } from '../components/MindMapCanvas';
import { QuestionCard } from '../components/QuestionCard';
import { saveNodeState } from '../lib/api';

interface ChapterStudyViewProps {
  chapter: ChapterDetail;
  focusNodeId?: string | null;
  bookmark: StudyBookmark | null;
  onSaveBookmark: (payload: {
    tab: 'study' | 'practice';
    chapter_id: string;
    chapter_title: string;
    view_mode: 'overview' | 'node';
    node_id: string;
    node_title: string;
  }) => void;
  onStartChapterPractice: (filter?: 'all' | 'weak' | 'tf' | 'multi') => void;
  onStartMockExam: () => void;
  onProgressUpdated: (qId: string, progress: QuestionProgress) => void;
  onNodeStateUpdated: (nodeId: string, clozeMastered: number, note: string) => void;
}

export function ChapterStudyView({
  chapter,
  focusNodeId,
  bookmark,
  onSaveBookmark,
  onStartChapterPractice,
  onStartMockExam,
  onProgressUpdated,
  onNodeStateUpdated,
}: ChapterStudyViewProps) {
  const initialIdx = focusNodeId
    ? Math.max(0, chapter.knowledge_nodes.findIndex((n) => n.node_id === focusNodeId))
    : 0;
  const [viewMode, setViewMode] = useState<'overview' | 'node'>(focusNodeId ? 'node' : 'overview');
  const [activeNodeIdx, setActiveNodeIdx] = useState(initialIdx);
  const [clozeMode, setClozeMode] = useState(false);
  const [hideDirHats, setHideDirHats] = useState(false);
  const [revealedDirIds, setRevealedDirIds] = useState<Record<string, boolean>>({});
  const [drillTab, setDrillTab] = useState<'single' | 'multi' | 'tf' | null>(null);

  const questionsByNode = useMemo(() => {
    const map: Record<string, StudyQuestion[]> = {};
    for (const q of chapter.questions) {
      if (!map[q.node_id]) map[q.node_id] = [];
      map[q.node_id].push(q);
    }
    return map;
  }, [chapter.questions]);

  const questionsByKp = useMemo(() => {
    const map: Record<string, StudyQuestion[]> = {};
    for (const q of chapter.questions) {
      if (q.kp_id) {
        if (!map[q.kp_id]) map[q.kp_id] = [];
        map[q.kp_id].push(q);
      }
    }
    return map;
  }, [chapter.questions]);

  const nodeStatsById = useMemo(() => {
    const map: Record<string, KnowledgeNode> = {};
    for (const n of chapter.knowledge_nodes) {
      map[n.node_id] = n;
    }
    return map;
  }, [chapter.knowledge_nodes]);

  const fullChapterMindmap: MindMapBranch = useMemo(() => {
    return {
      label: chapter.title,
      sublabel: chapter.pages,
      children: chapter.overview.mindmap_tree.map((sec) => ({
        label: sec.title,
        badge: sec.stage,
        sublabel: sec.pages,
        children: sec.children.map((child) => {
          const n = nodeStatsById[child.node_id];
          return {
            label: child.title,
            sublabel: child.pages,
            nodeId: child.node_id,
            weakCount: n?.stats.weak || 0,
            children: (child.branches || []).map((b) => ({
              label: b,
              nodeId: child.node_id,
            })),
          };
        }),
      })),
    };
  }, [chapter, nodeStatsById]);

  const openNodeById = (nodeId: string) => {
    const idx = chapter.knowledge_nodes.findIndex((n) => n.node_id === nodeId);
    if (idx >= 0) {
      setActiveNodeIdx(idx);
      setViewMode('node');
      setDrillTab(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSetNodeMastery = async (node: KnowledgeNode, level: number) => {
    onNodeStateUpdated(node.node_id, level, node.study_state.user_note);
    if (level > 0) {
      onSaveBookmark({
        tab: 'study',
        chapter_id: chapter.chapter_id,
        chapter_title: chapter.title,
        view_mode: 'node',
        node_id: node.node_id,
        node_title: node.subsection_title,
      });
    }
    await saveNodeState(node.node_id, {
      chapter_id: chapter.chapter_id,
      cloze_mastered: level,
      user_note: node.study_state.user_note,
    }).catch(() => {});
  };

  const activeNode = chapter.knowledge_nodes[activeNodeIdx];
  const isCurrentBookmarked = Boolean(
    bookmark &&
      bookmark.chapter_id === chapter.chapter_id &&
      bookmark.view_mode === viewMode &&
      (viewMode === 'overview' || bookmark.node_id === activeNode?.node_id)
  );

  const handlePinHere = () => {
    onSaveBookmark({
      tab: 'study',
      chapter_id: chapter.chapter_id,
      chapter_title: chapter.title,
      view_mode: viewMode,
      node_id: viewMode === 'node' && activeNode ? activeNode.node_id : '',
      node_title: viewMode === 'node' && activeNode ? activeNode.subsection_title : '',
    });
  };
  const activeNodeQs = activeNode ? questionsByNode[activeNode.node_id] || [] : [];
  const singles = activeNodeQs.filter((q) => q.type === 'single');
  const multis = activeNodeQs.filter((q) => q.type === 'multi');
  const tfs = activeNodeQs.filter((q) => q.type === 'tf');
  const activeDrillList =
    drillTab === 'single' ? singles : drillTab === 'multi' ? multis : drillTab === 'tf' ? tfs : [];

  const totalWeak = chapter.questions.filter((q) => q.progress.status === 'weak').length;

  const getPriorityStyle = (priority?: string) => {
    if (priority === '必考重点') {
      return { bg: 'var(--danger-soft)', fg: 'var(--highlight-red)' };
    }
    if (priority === '高频考点') {
      return { bg: 'var(--accent-soft)', fg: 'var(--accent)' };
    }
    return { bg: 'var(--bg-subtle)', fg: 'var(--ink-muted)' };
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-16">
      {/* Chapter Top Header */}
      <header className="space-y-4 pb-4" style={{ borderBottom: '1px solid var(--border)' }}>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs mb-1.5 tabular-nums" style={{ color: 'var(--ink-muted)' }}>
              <span>2023 年版教材 {chapter.pages}</span>
              <span>共 {chapter.stats.nodes} 个目</span>
              <span>{chapter.stats.total} 题（单选 {chapter.stats.single}，多选 {chapter.stats.multi}，判断 {chapter.stats.tf}）</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--ink)' }}>
              {chapter.title}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onStartChapterPractice('all')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <PlayCircle className="w-3.5 h-3.5" />
              本章专注刷题
            </button>
            {totalWeak > 0 && (
              <button
                type="button"
                onClick={() => onStartChapterPractice('weak')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                style={{
                  backgroundColor: 'var(--danger-soft)',
                  color: 'var(--highlight-red)',
                  border: '1px solid var(--border)',
                }}
              >
                攻克薄弱 ({totalWeak})
              </button>
            )}
            <button
              type="button"
              onClick={onStartMockExam}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--ink)',
                border: '1px solid var(--border-strong)',
              }}
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              全真模拟考
            </button>
          </div>
        </div>

        {/* Clean Two-Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-lg p-1" style={{ backgroundColor: 'var(--bg-subtle)', border: '1px solid var(--border)' }}>
            <button
              type="button"
              onClick={() => setViewMode('overview')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-medium cursor-pointer transition-colors"
              style={{
                backgroundColor: viewMode === 'overview' ? 'var(--bg-surface)' : 'transparent',
                color: viewMode === 'overview' ? 'var(--accent)' : 'var(--ink-secondary)',
                boxShadow: viewMode === 'overview' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
              }}
            >
              <Network className="w-4 h-4" strokeWidth={1.75} />
              第一层：全章思维导图与定性金句
            </button>
            <button
              type="button"
              onClick={() => setViewMode('node')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-medium cursor-pointer transition-colors"
              style={{
                backgroundColor: viewMode === 'node' ? 'var(--bg-surface)' : 'transparent',
                color: viewMode === 'node' ? 'var(--accent)' : 'var(--ink-secondary)',
                boxShadow: viewMode === 'node' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
              }}
            >
              <BookOpen className="w-4 h-4" strokeWidth={1.75} />
              第二与三层：单目专注精学（第 {activeNodeIdx + 1} 目，共 {chapter.knowledge_nodes.length} 目）
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePinHere}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
              style={{
                backgroundColor: isCurrentBookmarked ? 'var(--success-soft)' : 'var(--bg-surface)',
                color: isCurrentBookmarked ? 'var(--success)' : 'var(--accent)',
                border: `1px solid ${isCurrentBookmarked ? 'var(--success)' : 'var(--accent)'}`,
              }}
              title="把当前章/目记为上次学习位置，下次一键直达"
            >
              {isCurrentBookmarked ? (
                <>
                  <BookmarkCheck className="w-3.5 h-3.5" />
                  已标记：上次停在这里
                </>
              ) : (
                <>
                  <Bookmark className="w-3.5 h-3.5" />
                  标记学到这里
                </>
              )}
            </button>

            {viewMode === 'node' && (
              <button
                type="button"
                onClick={() => setClozeMode((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors"
                style={{
                  backgroundColor: clozeMode ? 'var(--highlight-red)' : 'var(--bg-surface)',
                  color: clozeMode ? '#FFFFFF' : 'var(--ink)',
                  border: `1px solid ${clozeMode ? 'var(--highlight-red)' : 'var(--border-strong)'}`,
                }}
              >
                {clozeMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {clozeMode ? '挖空背诵中（点红框核对）' : '开启红字挖空背诵'}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ==================== MODE A: FULL-CHAPTER MIND MAP & DIRECTORY JUDGMENTS ==================== */}
      {viewMode === 'overview' && (
        <div className="space-y-7">
          <section
            className="rounded-xl p-5 space-y-2.5"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
          >
            <h2 className="text-sm font-semibold m-0" style={{ color: 'var(--ink)' }}>
              全章四节主线（先抓住各节分工）
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {chapter.overview.chapter_thesis_lines.map((line, i) => (
                <div
                  key={i}
                  className="rounded-lg px-3.5 py-2.5 text-sm leading-relaxed"
                  style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink-secondary)' }}
                >
                  <span className="font-bold mr-1.5 tabular-nums" style={{ color: 'var(--accent)' }}>
                    0{i + 1}
                  </span>
                  {line}
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold m-0" style={{ color: 'var(--ink)' }}>
                全章思维导图（基于 2023 教材目录逐层展开）
              </h2>
              <button
                type="button"
                onClick={() => openNodeById(chapter.knowledge_nodes[0].node_id)}
                className="text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                style={{ color: 'var(--accent)' }}
              >
                从第 1 目开始精学
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <MindMapCanvas root={fullChapterMindmap} onSelectNode={openNodeById} />
          </section>

          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold m-0" style={{ color: 'var(--ink)' }}>
                  全章核心定性金句速览（单选与判断最高频）
                </h2>
                <p className="text-xs mt-0.5 m-0" style={{ color: 'var(--ink-muted)' }}>
                  一主语一卡片，标红加粗即为期末高频考眼，点击主语可直达对应小节原话。
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setHideDirHats((h) => !h);
                  setRevealedDirIds({});
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg cursor-pointer"
                style={{
                  backgroundColor: hideDirHats ? 'var(--highlight-red)' : 'var(--bg-surface)',
                  color: hideDirHats ? '#FFFFFF' : 'var(--ink)',
                  border: `1px solid ${hideDirHats ? 'var(--highlight-red)' : 'var(--border-strong)'}`,
                }}
              >
                {hideDirHats ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                {hideDirHats ? '显示全部红字帽子' : '遮盖红字帽子自测'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {chapter.overview.directory_judgments.map((dj) => {
                const shown = !hideDirHats || !!revealedDirIds[dj.id];
                return (
                  <div
                    key={dj.id}
                    className="rounded-xl p-4 space-y-2.5"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => openNodeById(dj.node_id)}
                        className="text-left text-[15px] font-bold hover:underline cursor-pointer"
                        style={{ color: 'var(--ink)' }}
                      >
                        {dj.subject}
                      </button>
                      <span
                        className="text-[11px] tabular-nums px-1.5 py-0.5 rounded shrink-0"
                        style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink-muted)' }}
                      >
                        教材 {dj.page_ref}
                      </span>
                    </div>

                    <div className="space-y-1">
                      {dj.hats.map((hat, idx) => (
                        <div key={idx} className="text-sm">
                          <span className="mr-1.5 text-xs" style={{ color: 'var(--ink-muted)' }}>
                            定位{dj.hats.length > 1 ? ` ${idx + 1}` : ''}：
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              hideDirHats &&
                              setRevealedDirIds((p) => ({ ...p, [dj.id]: !p[dj.id] }))
                            }
                            className={shown ? 'text-left font-bold' : 'cloze-blank text-left'}
                            style={shown ? { color: 'var(--highlight-red)' } : undefined}
                          >
                            {hat}
                          </button>
                        </div>
                      ))}
                    </div>

                    <div
                      className="pt-2 space-y-1 text-xs"
                      style={{ borderTop: '1px solid var(--border)', color: 'var(--ink-secondary)' }}
                    >
                      <div>
                        <span className="font-semibold mr-1" style={{ color: 'var(--success)' }}>
                          记住：
                        </span>
                        {dj.remember}
                      </div>
                      {dj.dont_confuse && (
                        <div>
                          <span className="font-semibold mr-1" style={{ color: 'var(--highlight-red)' }}>
                            别混：
                          </span>
                          {dj.dont_confuse}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* ==================== MODE B: FOCUSED SINGLE-SUBSECTION STUDY FLOW ==================== */}
      {viewMode === 'node' && activeNode && (
        <div className="space-y-6">
          {/* 12-Subsection Progress Ribbon */}
          <div
            className="rounded-xl p-3 overflow-x-auto"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
          >
            <div className="flex items-center gap-1.5 min-w-max">
              {chapter.knowledge_nodes.map((n, idx) => {
                const isCurr = idx === activeNodeIdx;
                const isMastered = n.study_state.cloze_mastered === 2;
                const hasWeak = n.stats.weak > 0;
                return (
                  <button
                    key={n.node_id}
                    type="button"
                    onClick={() => {
                      setActiveNodeIdx(idx);
                      setDrillTab(null);
                    }}
                    className="px-2.5 py-1.5 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                    style={{
                      backgroundColor: isCurr ? 'var(--accent)' : 'var(--bg-subtle)',
                      color: isCurr ? '#FFFFFF' : 'var(--ink-secondary)',
                      fontWeight: isCurr ? 600 : 400,
                    }}
                  >
                    <span className="tabular-nums">{n.section_id}</span>
                    <span className="max-w-[110px] truncate">
                      {n.subsection_title.replace(/^[一二三四五六七八九十]+、/, '')}
                    </span>
                    {isMastered ? (
                      <CheckCircle2 className="w-3 h-3 shrink-0" style={{ color: isCurr ? '#FFFFFF' : 'var(--success)' }} />
                    ) : hasWeak ? (
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: isCurr ? '#FFFFFF' : 'var(--highlight-red)' }}
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Focused Subsection Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs mb-1 flex flex-wrap items-center gap-2" style={{ color: 'var(--ink-muted)' }}>
                <span>{activeNode.section_title}</span>
                <span className="tabular-nums">教材 {activeNode.pages}</span>
                <span
                  className="px-2 py-0.5 rounded font-medium"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  {activeNode.logic_role}
                </span>
              </div>
              <h2 className="text-xl font-bold m-0" style={{ color: 'var(--ink)' }}>
                {activeNode.subsection_title}
              </h2>
            </div>

            <div className="flex items-center gap-1.5 shrink-0 text-xs">
              <span style={{ color: 'var(--ink-muted)' }}>掌握自评：</span>
              {[
                { v: 0, label: '未熟' },
                { v: 1, label: '模糊' },
                { v: 2, label: '已熟背' },
              ].map((opt) => {
                const on = activeNode.study_state.cloze_mastered === opt.v;
                return (
                  <button
                    key={opt.v}
                    type="button"
                    onClick={() => handleSetNodeMastery(activeNode, opt.v)}
                    className="px-2.5 py-1 rounded-md cursor-pointer transition-colors"
                    style={{
                      backgroundColor: on
                        ? opt.v === 2
                          ? 'var(--success)'
                          : 'var(--accent)'
                        : 'var(--bg-surface)',
                      color: on ? '#FFFFFF' : 'var(--ink-secondary)',
                      border: `1px solid ${on ? 'transparent' : 'var(--border)'}`,
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 1. Subsection Dedicated Graphical Mind Map */}
          <section className="space-y-2">
            <h3 className="text-sm font-semibold m-0" style={{ color: 'var(--ink)' }}>
              本目思维导图（先抓分支骨架）
            </h3>
            <MindMapCanvas root={activeNode.sub_mindmap} compact />
          </section>

          {/* 2. Structured Knowledge Points with Logic Step + Priority + Semantic Tags + Verbatim */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold m-0" style={{ color: 'var(--ink)' }}>
                分层重点精讲与 2023 教材原话（每句标明角色，重点标红加粗）
              </h3>
              <span className="text-xs tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                本目共 {activeNode.knowledge_points.length} 个递进考点
              </span>
            </div>

            {activeNode.knowledge_points.map((kp, kIdx) => {
              const pStyle = getPriorityStyle(kp.priority);
              const kpQs = questionsByKp[kp.kp_id] || [];
              const kpWrongs = kpQs.filter((q) => q.progress.status === 'weak').length;

              return (
                <div
                  key={kp.kp_id}
                  className="rounded-xl p-5 space-y-4"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border)',
                    boxShadow: 'var(--shadow-card)',
                  }}
                >
                  {/* Top metadata badges: Logic Step + Priority + Linked Question Count + Textbook Locator */}
                  <div className="space-y-2 pb-3" style={{ borderBottom: '1px solid var(--border)' }}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        {kp.priority && (
                          <span
                            className="px-2 py-0.5 rounded font-semibold"
                            style={{ backgroundColor: pStyle.bg, color: pStyle.fg }}
                          >
                            {kp.priority}
                          </span>
                        )}
                        {kp.logic_step && (
                          <span
                            className="px-2 py-0.5 rounded font-medium"
                            style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink-secondary)' }}
                          >
                            {kp.logic_step}
                          </span>
                        )}
                        {kpQs.length > 0 && (
                          <span
                            className="px-2 py-0.5 rounded tabular-nums"
                            style={{
                              backgroundColor: kpWrongs > 0 ? 'var(--danger-soft)' : 'var(--bg-subtle)',
                              color: kpWrongs > 0 ? 'var(--highlight-red)' : 'var(--ink-muted)',
                            }}
                          >
                            关联 {kpQs.length} 题{kpWrongs > 0 ? `（含 ${kpWrongs} 道薄弱题）` : ''}
                          </span>
                        )}
                      </div>

                      <span
                        className="inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-md shrink-0"
                        style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                      >
                        <MapPin className="w-3 h-3" strokeWidth={2} />
                        {kp.textbook_loc}
                      </span>
                    </div>

                    <h4 className="text-[16px] font-bold m-0" style={{ color: 'var(--ink)' }}>
                      {kIdx + 1}. {kp.kp_title}
                    </h4>
                  </div>

                  {/* Semantic-Labeled Key Points (Left Tag Pill + Right Crisp Sentence) */}
                  <div className="space-y-2.5">
                    {kp.key_points.map((pt, pIdx) => {
                      const isObj = typeof pt !== 'string';
                      const tag = isObj ? pt.tag : '';
                      const text = isObj ? pt.text : pt;
                      return (
                        <div key={pIdx} className="flex items-start gap-2.5 text-[15px] leading-relaxed">
                          {tag && (
                            <span
                              className="shrink-0 mt-0.5 px-2 py-0.5 rounded text-xs font-semibold min-w-[4.5rem] text-center"
                              style={{
                                backgroundColor: 'var(--bg-subtle)',
                                border: '1px solid var(--border)',
                                color: 'var(--accent)',
                              }}
                            >
                              {tag}
                            </span>
                          )}
                          <div className="flex-1" style={{ color: 'var(--ink)' }}>
                            <ClozeText text={text} clozeMode={clozeMode} />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* 100% Verbatim 2023 Textbook Quote */}
                  <div
                    className="rounded-lg px-4 py-3.5 space-y-1.5"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div className="text-xs font-semibold flex items-center justify-between" style={{ color: 'var(--ink-muted)' }}>
                      <span>2023 版教材原话对照</span>
                      {clozeMode && (
                        <span style={{ color: 'var(--highlight-red)' }}>点击下方空白处翻开核对</span>
                      )}
                    </div>
                    <p
                      className="m-0 text-[15px] leading-[1.85] font-serif-quote"
                      style={{ color: 'var(--ink)' }}
                    >
                      <ClozeText text={kp.verbatim_quote} clozeMode={clozeMode} />
                    </p>
                  </div>
                </div>
              );
            })}
          </section>

          {/* 3. Crisp 1-to-1 Confusion Pairs */}
          {activeNode.confusion_pairs.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="text-sm font-semibold m-0 flex items-center gap-1.5" style={{ color: 'var(--ink)' }}>
                <Scale className="w-4 h-4" style={{ color: 'var(--amber)' }} />
                本目高频易混辨析（1 对 1 极简对照）
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {activeNode.confusion_pairs.map((pair, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl p-4 space-y-2.5"
                    style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
                  >
                    <div className="text-xs font-semibold" style={{ color: 'var(--amber)' }}>
                      辨析点：{pair.dimension}
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 text-xs sm:text-sm">
                      <div
                        className="rounded-lg p-2.5 space-y-1"
                        style={{ backgroundColor: 'var(--accent-soft)' }}
                      >
                        <div className="font-bold" style={{ color: 'var(--accent)' }}>
                          {pair.left_term}
                        </div>
                        <div style={{ color: 'var(--ink)' }}>{pair.left_desc}</div>
                      </div>
                      <div
                        className="rounded-lg p-2.5 space-y-1"
                        style={{ backgroundColor: 'var(--danger-soft)' }}
                      >
                        <div className="font-bold" style={{ color: 'var(--highlight-red)' }}>
                          {pair.right_term}
                        </div>
                        <div style={{ color: 'var(--ink)' }}>{pair.right_desc}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 4. Layer 3: Inline Practice for THIS Subsection */}
          <section
            className="rounded-xl p-5 space-y-4"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ListChecks className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                <h3 className="text-sm font-semibold m-0" style={{ color: 'var(--ink)' }}>
                  第三层：本目随堂验收（共 {activeNodeQs.length} 题，每题提交即显示教材原话依据）
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { key: 'single' as const, label: `单选题（${singles.length}）`, disabled: singles.length === 0 },
                  { key: 'multi' as const, label: `多选题（${multis.length}）`, disabled: multis.length === 0 },
                  { key: 'tf' as const, label: `判断题（${tfs.length}）`, disabled: tfs.length === 0 },
                ].map((t) => {
                  const isOn = drillTab === t.key;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      disabled={t.disabled}
                      onClick={() => setDrillTab(isOn ? null : t.key)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors disabled:opacity-40"
                      style={{
                        backgroundColor: isOn ? 'var(--accent)' : 'var(--bg-subtle)',
                        color: isOn ? '#FFFFFF' : 'var(--ink)',
                      }}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {drillTab === null ? (
              <p className="text-xs m-0" style={{ color: 'var(--ink-muted)' }}>
                点击上方「单选题」「多选题」或「判断题」展开本小节配套习题，提交后自动显示 2023 教材原话依据与避坑解析。
              </p>
            ) : (
              <div className="space-y-3">
                {activeDrillList.map((q, qIdx) => (
                  <QuestionCard
                    key={q.id}
                    question={q}
                    indexLabel={`第 ${qIdx + 1} 题`}
                    mode="study"
                    onProgressUpdated={onProgressUpdated}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Prev & Next Subsection Navigation */}
          <div className="flex items-center justify-between gap-3 pt-2">
            <button
              type="button"
              disabled={activeNodeIdx === 0}
              onClick={() => {
                setActiveNodeIdx((i) => Math.max(0, i - 1));
                setDrillTab(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-medium cursor-pointer disabled:opacity-40"
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-strong)',
                color: 'var(--ink)',
              }}
            >
              <ArrowLeft className="w-4 h-4" />
              上一目
            </button>

            <button
              type="button"
              onClick={() => {
                setViewMode('overview');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="text-xs font-medium px-3 py-2 rounded-lg cursor-pointer"
              style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink-secondary)' }}
            >
              返回全章导图
            </button>

            <button
              type="button"
              disabled={activeNodeIdx >= chapter.knowledge_nodes.length - 1}
              onClick={() => {
                setActiveNodeIdx((i) => Math.min(chapter.knowledge_nodes.length - 1, i + 1));
                setDrillTab(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-medium text-white cursor-pointer disabled:opacity-40"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              进入下一目
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
