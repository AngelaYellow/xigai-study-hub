import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Filter,
  Grid,
  Keyboard,
  Shuffle,
} from 'lucide-react';
import type { ChapterDetail, QuestionProgress, StudyQuestion } from '../types';
import type { FullBankResponse } from '../lib/api';
import { QuestionCard } from '../components/QuestionCard';

export type PracticeFilter = 'all' | 'weak' | 'single' | 'multi' | 'tf' | 'starred' | 'errata';
export type PracticeScope = 'chapter' | 'all_chapters';

interface PracticeViewProps {
  chapter: ChapterDetail;
  fullBank: FullBankResponse | null;
  initialFilter?: PracticeFilter;
  initialScope?: PracticeScope;
  onProgressUpdated: (qId: string, progress: QuestionProgress) => void;
  onBackToStudy: () => void;
}

export function PracticeView({
  chapter,
  fullBank,
  initialFilter = 'all',
  initialScope = 'chapter',
  onProgressUpdated,
  onBackToStudy,
}: PracticeViewProps) {
  const [scope, setScope] = useState<PracticeScope>(initialScope);
  const [filter, setFilter] = useState<PracticeFilter>(initialFilter);
  const [hideLegacyRemoved, setHideLegacyRemoved] = useState(false);
  const [shuffled, setShuffled] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [showGrid, setShowGrid] = useState(false);

  useEffect(() => {
    setFilter(initialFilter);
    setScope(initialScope);
    setCurrentIdx(0);
  }, [initialFilter, initialScope, chapter.chapter_id]);

  const sourceQuestions: StudyQuestion[] = useMemo(() => {
    const raw = scope === 'all_chapters' && fullBank ? fullBank.questions : chapter.questions;
    return hideLegacyRemoved ? raw.filter((q) => !q.is_legacy_removed) : raw;
  }, [scope, fullBank, chapter.questions, hideLegacyRemoved]);

  const filteredList = useMemo(() => {
    const base = sourceQuestions.filter((q) => {
      if (filter === 'weak') return q.progress.status === 'weak' || q.progress.status === 'learning';
      if (filter === 'single') return q.type === 'single';
      if (filter === 'multi') return q.type === 'multi';
      if (filter === 'tf') return q.type === 'tf';
      if (filter === 'starred') return Boolean(q.progress.starred);
      if (filter === 'errata') return Boolean(q.errata_note || q.legacy_note);
      return true;
    });
    if (!shuffled) return base;
    return [...base].sort((a, b) => a.stem.localeCompare(b.stem));
  }, [sourceQuestions, filter, shuffled]);

  useEffect(() => {
    if (currentIdx >= filteredList.length && filteredList.length > 0) {
      setCurrentIdx(0);
    }
  }, [filteredList.length, currentIdx]);

  const currentQ = filteredList[currentIdx];
  const nodeBreadcrumb = useMemo(() => {
    if (!currentQ) return '';
    if (scope === 'all_chapters' && fullBank?.node_titles[currentQ.node_id]) {
      return fullBank.node_titles[currentQ.node_id];
    }
    const found = chapter.knowledge_nodes.find((n) => n.node_id === currentQ.node_id);
    return found ? `${found.section_id} ${found.subsection_title}` : chapter.title;
  }, [currentQ, scope, fullBank, chapter]);

  const filterChips: { key: PracticeFilter; label: string; count: number }[] = [
    { key: 'all', label: '全部题库', count: sourceQuestions.length },
    {
      key: 'weak',
      label: '待消薄弱与巩固',
      count: sourceQuestions.filter((q) => q.progress.status === 'weak' || q.progress.status === 'learning').length,
    },
    { key: 'single', label: '单选题', count: sourceQuestions.filter((q) => q.type === 'single').length },
    { key: 'multi', label: '多选题', count: sourceQuestions.filter((q) => q.type === 'multi').length },
    { key: 'tf', label: '2023精编判断', count: sourceQuestions.filter((q) => q.type === 'tf').length },
    {
      key: 'errata',
      label: '勘误与双轨防坑',
      count: sourceQuestions.filter((q) => q.errata_note || q.legacy_note).length,
    },
    {
      key: 'starred',
      label: '已收藏',
      count: sourceQuestions.filter((q) => q.progress.starred).length,
    },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-5 pb-24 sm:pb-12">
      {/* Header + Scope Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold" style={{ color: 'var(--ink)' }}>
            {scope === 'all_chapters' ? '全书 18 章跨章刷题' : `${chapter.title} 专注刷题`}
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
            所有作答实时同步至后端数据库，错题需连对 2 次方移出薄弱强化队列。
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg p-0.5 text-xs" style={{ backgroundColor: 'var(--bg-subtle)', border: '1px solid var(--border)' }}>
            <button
              type="button"
              onClick={() => {
                setScope('chapter');
                setCurrentIdx(0);
              }}
              className="px-2.5 py-1 rounded-md font-medium cursor-pointer"
              style={{
                backgroundColor: scope === 'chapter' ? 'var(--bg-surface)' : 'transparent',
                color: scope === 'chapter' ? 'var(--accent)' : 'var(--ink-secondary)',
              }}
            >
              仅当前章
            </button>
            <button
              type="button"
              disabled={!fullBank}
              onClick={() => {
                setScope('all_chapters');
                setCurrentIdx(0);
              }}
              className="px-2.5 py-1 rounded-md font-medium cursor-pointer disabled:opacity-40"
              style={{
                backgroundColor: scope === 'all_chapters' ? 'var(--bg-surface)' : 'transparent',
                color: scope === 'all_chapters' ? 'var(--accent)' : 'var(--ink-secondary)',
              }}
            >
              全书 18 章
            </button>
          </div>

          <button
            type="button"
            onClick={onBackToStudy}
            className="text-xs font-medium px-3 py-1.5 rounded-lg cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-strong)',
              color: 'var(--ink)',
            }}
          >
            返回三层精学
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <Filter className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ink-muted)' }} />
        {filterChips.map((chip) => {
          const active = filter === chip.key;
          return (
            <button
              key={chip.key}
              type="button"
              onClick={() => {
                setFilter(chip.key);
                setCurrentIdx(0);
              }}
              className="px-2.5 py-1 rounded-lg text-xs font-medium tabular-nums cursor-pointer transition-colors"
              style={{
                backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                color: active ? '#FFFFFF' : 'var(--ink-secondary)',
                border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
              }}
            >
              {chip.label} ({chip.count})
            </button>
          );
        })}

        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setHideLegacyRemoved((h) => !h);
              setCurrentIdx(0);
            }}
            className="px-2.5 py-1 rounded-lg text-xs cursor-pointer"
            style={{
              backgroundColor: hideLegacyRemoved ? 'var(--amber-soft)' : 'var(--bg-surface)',
              color: hideLegacyRemoved ? 'var(--amber)' : 'var(--ink-secondary)',
              border: '1px solid var(--border)',
            }}
          >
            {hideLegacyRemoved ? '已隐藏旧教材遗留题' : '含旧教材遗留题'}
          </button>
          <button
            type="button"
            onClick={() => {
              setShuffled((s) => !s);
              setCurrentIdx(0);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs cursor-pointer"
            style={{
              backgroundColor: shuffled ? 'var(--accent-soft)' : 'var(--bg-surface)',
              color: shuffled ? 'var(--accent)' : 'var(--ink-secondary)',
              border: '1px solid var(--border)',
            }}
          >
            <Shuffle className="w-3.5 h-3.5" />
            {shuffled ? '乱序' : '按知识点序'}
          </button>
          <button
            type="button"
            onClick={() => setShowGrid((g) => !g)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs cursor-pointer"
            style={{
              backgroundColor: showGrid ? 'var(--accent-soft)' : 'var(--bg-surface)',
              color: showGrid ? 'var(--accent)' : 'var(--ink-secondary)',
              border: '1px solid var(--border)',
            }}
          >
            <Grid className="w-3.5 h-3.5" />
            题卡
          </button>
        </div>
      </div>

      {/* Collapsible Question Grid Navigator */}
      {showGrid && filteredList.length > 0 && (
        <div
          className="rounded-xl p-4 grid grid-cols-8 sm:grid-cols-12 gap-1.5 max-h-60 overflow-y-auto"
          style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
        >
          {filteredList.map((q, idx) => {
            const st = q.progress.status;
            const isCurr = idx === currentIdx;
            let bg = 'var(--bg-subtle)';
            let col = 'var(--ink-secondary)';
            if (st === 'weak') {
              bg = 'var(--danger-soft)';
              col = 'var(--highlight-red)';
            } else if (st === 'mastered') {
              bg = 'var(--success-soft)';
              col = 'var(--success)';
            }
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => {
                  setCurrentIdx(idx);
                  setShowGrid(false);
                }}
                className="h-8 rounded text-xs font-medium tabular-nums cursor-pointer"
                style={{
                  backgroundColor: isCurr ? 'var(--accent)' : bg,
                  color: isCurr ? '#FFFFFF' : col,
                }}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      )}

      {filteredList.length > 0 && currentQ ? (
        <>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs" style={{ color: 'var(--ink-muted)' }}>
              <span className="truncate">所属考点：{nodeBreadcrumb}</span>
              <span className="tabular-nums font-semibold shrink-0 ml-2">
                第 {currentIdx + 1} 题（共 {filteredList.length} 题）
              </span>
            </div>
            <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--border)' }}>
              <div
                className="h-full transition-all duration-200"
                style={{
                  width: `${((currentIdx + 1) / filteredList.length) * 100}%`,
                  backgroundColor: 'var(--accent)',
                }}
              />
            </div>
          </div>

          <QuestionCard
            question={currentQ}
            indexLabel={`第 ${currentIdx + 1} 题`}
            mode={filter === 'weak' ? 'weakness' : 'practice'}
            enableKeyboard
            onProgressUpdated={onProgressUpdated}
            onNext={
              currentIdx < filteredList.length - 1
                ? () => setCurrentIdx((i) => i + 1)
                : undefined
            }
          />

          <div
            className="fixed bottom-14 left-0 right-0 sm:static px-4 py-2.5 sm:p-0 flex items-center justify-between gap-3 z-20"
            style={{
              backgroundColor: 'var(--bg-paper)',
              borderTop: '1px solid var(--border)',
            }}
          >
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg text-sm font-medium cursor-pointer disabled:opacity-40"
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-strong)',
                color: 'var(--ink)',
              }}
            >
              <ChevronLeft className="w-4 h-4" />
              上一题
            </button>

            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs" style={{ color: 'var(--ink-muted)' }}>
              <Keyboard className="w-3.5 h-3.5" />
              快捷键：A至D 或 1至4 选择，T或F 判断，Enter 提交与下一题
            </span>

            <button
              type="button"
              disabled={currentIdx >= filteredList.length - 1}
              onClick={() => setCurrentIdx((i) => Math.min(filteredList.length - 1, i + 1))}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg text-sm font-medium text-white cursor-pointer disabled:opacity-40"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              下一题
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </>
      ) : (
        <div
          className="rounded-xl p-10 text-center space-y-2"
          style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
        >
          <div className="text-base font-semibold" style={{ color: 'var(--ink)' }}>
            当前筛选条件下暂无待刷题目
          </div>
          <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
            {filter === 'weak'
              ? '恭喜！当前范围内所有题目均已达到连对 2 次的稳固标准，可以去全真模拟考检验实力。'
              : '请切换其他筛选条件继续练习。'}
          </p>
        </div>
      )}
    </div>
  );
}
