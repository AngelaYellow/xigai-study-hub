import { useMemo, useState } from 'react';
import { AlertTriangle, Flame, PlayCircle, Search, ShieldAlert } from 'lucide-react';
import type { ChapterDetail, ErrataItem } from '../types';

interface WeaknessErrataViewProps {
  chapter: ChapterDetail;
  errata: ErrataItem[];
  initialTab?: 'weakness' | 'errata';
  onStartWeakDrill: () => void;
  onJumpToNode: (nodeId: string) => void;
}

export function WeaknessErrataView({
  chapter,
  errata,
  initialTab = 'weakness',
  onStartWeakDrill,
  onJumpToNode,
}: WeaknessErrataViewProps) {
  const [tab, setTab] = useState<'weakness' | 'errata'>(initialTab);
  const [errataFilter, setErrataFilter] = useState<'all' | 'severe' | 'legacy' | 'typo'>('all');
  const [query, setQuery] = useState('');

  const weakQuestions = useMemo(
    () => chapter.questions.filter((q) => q.progress.status === 'weak'),
    [chapter.questions]
  );

  const nodeWeaknessRank = useMemo(() => {
    return [...chapter.knowledge_nodes]
      .map((n) => ({
        ...n,
        weakRatio: n.stats.total ? Math.round((n.stats.weak / n.stats.total) * 100) : 0,
      }))
      .sort((a, b) => b.stats.weak - a.stats.weak || b.weakRatio - a.weakRatio);
  }, [chapter.knowledge_nodes]);

  const filteredErrata = useMemo(() => {
    return errata.filter((item) => {
      if (errataFilter === 'severe') {
        if (!['official_answer_wrong', 'platform_trap_fixed', 'number_truncated'].includes(item.errata_type || '')) {
          return false;
        }
      } else if (errataFilter === 'legacy') {
        if (!item.legacy_note) return false;
      } else if (errataFilter === 'typo') {
        if (!['typo', 'option_split', 'watermark'].includes(item.errata_type || '')) return false;
      }
      if (query.trim()) {
        const hay = `${item.id} ${item.chapter_id} ${item.errata_note || ''} ${item.legacy_note || ''}`.toLowerCase();
        return hay.includes(query.trim().toLowerCase());
      }
      return true;
    });
  }, [errata, errataFilter, query]);

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-16">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4" style={{ borderBottom: '1px solid var(--border)' }}>
        <h1 className="text-xl font-bold" style={{ color: 'var(--ink)' }}>
          薄弱点诊断与 2023 教材勘误台账
        </h1>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTab('weakness')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
            style={{
              backgroundColor: tab === 'weakness' ? 'var(--accent)' : 'var(--bg-surface)',
              color: tab === 'weakness' ? '#FFFFFF' : 'var(--ink-secondary)',
              border: `1px solid ${tab === 'weakness' ? 'var(--accent)' : 'var(--border)'}`,
            }}
          >
            <Flame className="w-3.5 h-3.5" />
            第八章薄弱雷达 ({weakQuestions.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('errata')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
            style={{
              backgroundColor: tab === 'errata' ? 'var(--accent)' : 'var(--bg-surface)',
              color: tab === 'errata' ? '#FFFFFF' : 'var(--ink-secondary)',
              border: `1px solid ${tab === 'errata' ? 'var(--accent)' : 'var(--border)'}`,
            }}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            全书 575 题勘误台账 ({errata.length})
          </button>
        </div>
      </div>

      {tab === 'weakness' ? (
        <div className="space-y-6">
          <div
            className="rounded-xl p-5 flex flex-wrap items-center justify-between gap-4"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
          >
            <div className="space-y-1">
              <div className="text-base font-semibold" style={{ color: 'var(--ink)' }}>
                {chapter.title} 当前待攻克薄弱题：{weakQuestions.length} 道
              </div>
              <p className="text-xs m-0" style={{ color: 'var(--ink-muted)' }}>
                所有错题均已按所属知识点聚合，建议先回看高错率知识节点的易混对比表，再一键进入薄弱题连对清零。
              </p>
            </div>
            <button
              type="button"
              disabled={weakQuestions.length === 0}
              onClick={onStartWeakDrill}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white cursor-pointer disabled:opacity-40"
              style={{ backgroundColor: 'var(--danger)' }}
            >
              <PlayCircle className="w-4 h-4" />
              立即清零这 {weakQuestions.length} 道薄弱题
            </button>
          </div>

          {/* Node Weakness Ranking */}
          <div className="space-y-2.5">
            <h2 className="text-sm font-semibold" style={{ color: 'var(--ink)' }}>
              按知识点薄弱程度排序（优先攻克排在最前面的节点）
            </h2>
            <div className="rounded-xl divide-y" style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}>
              {nodeWeaknessRank.map((n) => (
                <div
                  key={n.node_id}
                  className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="min-w-0">
                    <div className="font-medium" style={{ color: 'var(--ink)' }}>
                      {n.section_id} {n.subsection_title}
                    </div>
                    <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                      共 {n.stats.total} 题（已稳固 {n.stats.mastered}，巩固中 {n.stats.learning}，薄弱 {n.stats.weak}）
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className="text-xs font-semibold tabular-nums px-2 py-0.5 rounded"
                      style={{
                        backgroundColor: n.stats.weak > 0 ? 'var(--danger-soft)' : 'var(--success-soft)',
                        color: n.stats.weak > 0 ? 'var(--danger)' : 'var(--success)',
                      }}
                    >
                      薄弱 {n.stats.weak} 题
                    </span>
                    <button
                      type="button"
                      onClick={() => onJumpToNode(n.node_id)}
                      className="text-xs font-medium px-2.5 py-1 rounded cursor-pointer"
                      style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                    >
                      去复盘节点
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { k: 'all' as const, label: '全部记录' },
                { k: 'severe' as const, label: '官方错答、坑题与数据截断' },
                { k: 'legacy' as const, label: '2023旧口径双轨提示' },
                { k: 'typo' as const, label: '错别字、水印与缺项修复' },
              ].map((c) => (
                <button
                  key={c.k}
                  type="button"
                  onClick={() => setErrataFilter(c.k)}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer"
                  style={{
                    backgroundColor: errataFilter === c.k ? 'var(--accent)' : 'var(--bg-surface)',
                    color: errataFilter === c.k ? '#FFFFFF' : 'var(--ink-secondary)',
                    border: `1px solid ${errataFilter === c.k ? 'var(--accent)' : 'var(--border)'}`,
                  }}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5" style={{ color: 'var(--ink-muted)' }} />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索题号或关键词..."
                className="pl-8 pr-3 py-1.5 rounded-lg text-xs w-56"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  border: '1px solid var(--border-strong)',
                  color: 'var(--ink)',
                }}
              />
            </div>
          </div>

          <div className="rounded-xl divide-y" style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}>
            {filteredErrata.map((item) => (
              <div key={item.id} className="p-4 space-y-1.5 text-xs sm:text-sm" style={{ borderColor: 'var(--border)' }}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold tabular-nums" style={{ color: 'var(--ink)' }}>
                    {item.id}
                  </span>
                  <span style={{ color: 'var(--ink-muted)' }}>
                    {item.source_quiz} #{item.source_no}
                  </span>
                  {item.answer_2023 !== item.platform_answer && (
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded font-semibold"
                      style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
                    >
                      <AlertTriangle className="w-3 h-3" />
                      2023正解 {item.answer_2023}（原平台误判 {item.platform_answer}）
                    </span>
                  )}
                  {item.is_legacy_removed && (
                    <span
                      className="px-2 py-0.5 rounded font-medium"
                      style={{ backgroundColor: 'var(--amber-soft)', color: 'var(--amber)' }}
                    >
                      2023教材已删旧模块
                    </span>
                  )}
                </div>
                {item.errata_note && (
                  <div style={{ color: 'var(--ink-secondary)' }}>
                    <strong style={{ color: 'var(--danger)' }}>勘误：</strong>
                    {item.errata_note}
                  </div>
                )}
                {item.legacy_note && (
                  <div style={{ color: 'var(--ink-secondary)' }}>
                    <strong style={{ color: 'var(--amber)' }}>双轨提示：</strong>
                    {item.legacy_note}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
