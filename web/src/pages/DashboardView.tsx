import {
  ArrowRight,
  Bookmark,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Flame,
  History,
  ShieldAlert,
} from 'lucide-react';
import type { OverviewResponse, StudyBookmark } from '../types';

interface DashboardViewProps {
  overview: OverviewResponse;
  bookmark: StudyBookmark | null;
  onResumeBookmark: () => void;
  onOpenChapter: (chapterId: string) => void;
  onStartWeaknessDrill: () => void;
  onStartMockExam: () => void;
  onOpenErrata: () => void;
}

export function DashboardView({
  overview,
  bookmark,
  onResumeBookmark,
  onOpenChapter,
  onStartWeaknessDrill,
  onStartMockExam,
  onOpenErrata,
}: DashboardViewProps) {
  const { summary, chapters, recent_exams } = overview;

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      {/* Header + Action Strip */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5" style={{ borderBottom: '1px solid var(--border)' }}>
        <div>
          <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--ink)' }}>
            习概 2023 版 期末满分复习台
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--ink-secondary)' }}>
            严格以 2023 年版教材为唯一标准，三层脉络精学，单选多选判断全覆盖，实时云端进度同步。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onStartWeaknessDrill}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white cursor-pointer"
            style={{ backgroundColor: 'var(--highlight-red)' }}
          >
            <Flame className="w-4 h-4" strokeWidth={1.75} />
            全书薄弱错题清零 ({summary.weak_count})
          </button>
          <button
            type="button"
            onClick={onStartMockExam}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium text-white cursor-pointer"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <ClipboardCheck className="w-4 h-4" strokeWidth={1.75} />
            全书 100 分期末模拟考
          </button>
          <button
            type="button"
            onClick={() => onOpenChapter('ch00')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-strong)',
              color: 'var(--ink)',
            }}
          >
            <BookOpen className="w-4 h-4" style={{ color: 'var(--accent)' }} strokeWidth={1.75} />
            从导论开始精学
          </button>
        </div>
      </div>

      {/* Continue Learning Bookmark Banner */}
      {bookmark && (
        <div
          className="rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-strong)',
          }}
        >
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <History className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold" style={{ color: 'var(--accent)' }}>
                  上次学到这里
                </span>
                <span style={{ color: 'var(--ink-muted)' }}>
                  {new Date(bookmark.updated_at).toLocaleString('zh-CN', {
                    month: 'numeric',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <div className="text-sm font-bold truncate mt-0.5" style={{ color: 'var(--ink)' }}>
                {bookmark.chapter_title}
                {bookmark.node_title ? ` · ${bookmark.node_title}` : ' · 全章思维导图'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onResumeBookmark}
            className="px-4 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer shrink-0 inline-flex items-center justify-center gap-1.5"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            一键回到上次位置
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Compact Horizontal Metrics Bar (no bloated hero cards) */}
      <div
        className="rounded-xl px-5 py-4 grid grid-cols-2 sm:grid-cols-5 gap-4"
        style={{
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border)',
        }}
      >
        <div>
          <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>全书题库总量</div>
          <div className="text-xl font-bold tabular-nums mt-0.5" style={{ color: 'var(--ink)' }}>
            {summary.total_questions}
            <span className="text-xs font-normal ml-1" style={{ color: 'var(--ink-muted)' }}>
              (含判断 {summary.tf_total})
            </span>
          </div>
        </div>
        <div>
          <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>已稳固 (连对≥2)</div>
          <div className="text-xl font-bold tabular-nums mt-0.5" style={{ color: 'var(--success)' }}>
            {summary.mastered_count}
          </div>
        </div>
        <div>
          <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>待攻克薄弱题</div>
          <div className="text-xl font-bold tabular-nums mt-0.5" style={{ color: 'var(--danger)' }}>
            {summary.weak_count}
          </div>
        </div>
        <div>
          <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>今日刷题记录</div>
          <div className="text-xl font-bold tabular-nums mt-0.5" style={{ color: 'var(--accent)' }}>
            {summary.attempts_today}
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenErrata}
          className="text-left group cursor-pointer"
        >
          <div className="text-xs inline-flex items-center gap-1" style={{ color: 'var(--amber)' }}>
            <ShieldAlert className="w-3.5 h-3.5" strokeWidth={1.75} />
            2023 勘误与双轨台账
          </div>
          <div className="text-xl font-bold tabular-nums mt-0.5 group-hover:underline" style={{ color: 'var(--amber)' }}>
            {summary.errata_total} 条
          </div>
        </button>
      </div>

      {/* 18-Chapter Mastery Table */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold" style={{ color: 'var(--ink)' }}>
            全书 18 章掌握度与首刷薄弱全景（已精建 {summary.ready_chapters} 章，共 {summary.total_chapters} 章）
          </h2>
          <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
            红色标出首刷错率 ≥ 25% 的重点失分章
          </span>
        </div>

        <div
          className="rounded-xl overflow-hidden"
          style={{
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border)',
          }}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr
                  className="text-left text-xs"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderBottom: '1px solid var(--border)',
                    color: 'var(--ink-muted)',
                  }}
                >
                  <th className="py-2.5 px-4 font-medium">章节与 2023 教材页码</th>
                  <th className="py-2.5 px-3 font-medium text-right">题量（原题与判断）</th>
                  <th className="py-2.5 px-3 font-medium text-right">首刷错率</th>
                  <th className="py-2.5 px-3 font-medium text-right">当前待消薄弱</th>
                  <th className="py-2.5 px-3 font-medium">状态与入口</th>
                </tr>
              </thead>
              <tbody>
                {chapters.map((ch) => {
                  const highRisk = ch.first_pass_error_rate >= 25;
                  return (
                    <tr
                      key={ch.id}
                      style={{ borderBottom: '1px solid var(--border)' }}
                      className={ch.structured_ready ? 'hover:opacity-95' : 'opacity-80'}
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-medium" style={{ color: 'var(--ink)' }}>
                            {ch.num === 0 ? ch.title : `${ch.short} ${ch.title}`}
                          </span>
                          <span className="text-xs tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                            {ch.pages}
                          </span>
                          {bookmark?.chapter_id === ch.id && (
                            <span
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[11px] font-semibold"
                              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                            >
                              <Bookmark className="w-2.5 h-2.5" fill="currentColor" />
                              上次停在这里
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums" style={{ color: 'var(--ink-secondary)' }}>
                        {ch.yunyu_total}
                        {ch.tf_total > 0 && (
                          <span className="ml-1 font-medium" style={{ color: 'var(--accent)' }}>
                            +{ch.tf_total}判
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums">
                        <span
                          className="px-2 py-0.5 rounded text-xs font-medium"
                          style={{
                            backgroundColor: highRisk ? 'var(--danger-soft)' : 'var(--bg-subtle)',
                            color: highRisk ? 'var(--danger)' : 'var(--ink-secondary)',
                          }}
                        >
                          {ch.first_pass_error_rate.toFixed(1)}%
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums">
                        <span
                          className="font-semibold"
                          style={{ color: ch.weak_count > 0 ? 'var(--danger)' : 'var(--success)' }}
                        >
                          {ch.weak_count}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        {ch.structured_ready ? (
                          <button
                            type="button"
                            onClick={() => onOpenChapter(ch.id)}
                            className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-md cursor-pointer"
                            style={{
                              backgroundColor: 'var(--accent-soft)',
                              color: 'var(--accent)',
                            }}
                          >
                            进入三层精学
                            <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
                          </button>
                        ) : (
                          <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                            已清洗 {ch.yunyu_total} 题，待三层精建
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Recent Mock Exam Records */}
      {recent_exams.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold" style={{ color: 'var(--ink)' }}>
            近期全真模拟考记录
          </h2>
          <div
            className="rounded-xl divide-y"
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border)',
            }}
          >
            {recent_exams.map((ex) => {
              const pct = Math.round((ex.score / ex.max_score) * 100);
              return (
                <div
                  key={ex.id}
                  className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-sm"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2
                      className="w-4 h-4"
                      style={{ color: pct >= 90 ? 'var(--success)' : 'var(--amber)' }}
                    />
                    <span className="font-medium">{ex.title}</span>
                    <span className="text-xs tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                      {new Date(ex.created_at).toLocaleString('zh-CN')}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 tabular-nums">
                    <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                      答对 {ex.correct_count}/{ex.total_questions}
                    </span>
                    <span
                      className="font-bold"
                      style={{ color: pct >= 90 ? 'var(--success)' : 'var(--accent)' }}
                    >
                      {ex.score} / {ex.max_score} 分 ({pct}%)
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
