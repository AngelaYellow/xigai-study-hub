import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  CloudCheck,
  CloudOff,
  History,
  X,
  XCircle,
} from 'lucide-react';
import type { QuestionProgress, StudyQuestion } from '../types';
import { submitAttempt, toggleStar } from '../lib/api';
import { ClozeText } from './ClozeText';

interface QuestionCardProps {
  question: StudyQuestion;
  indexLabel?: string;
  mode: 'study' | 'practice' | 'weakness';
  enableKeyboard?: boolean;
  onProgressUpdated?: (qId: string, progress: QuestionProgress) => void;
  onNext?: () => void;
}

export function QuestionCard({
  question,
  indexLabel,
  mode,
  enableKeyboard = false,
  onProgressUpdated,
  onNext,
}: QuestionCardProps) {
  const [selected, setSelected] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [syncState, setSyncState] = useState<'idle' | 'synced' | 'offline'>('idle');
  const [starred, setStarred] = useState(Boolean(question.progress?.starred));
  const [startedAt, setStartedAt] = useState<number>(() => Date.now());

  useEffect(() => {
    setSelected([]);
    setSubmitted(false);
    setSyncState('idle');
    setStarred(Boolean(question.progress?.starred));
    setStartedAt(Date.now());
  }, [question.id]);

  const optionEntries =
    question.type === 'tf'
      ? [
          ['T', '正确'],
          ['F', '错误'],
        ]
      : Object.entries(question.options);

  const normalizedUserAns = [...selected].sort().join('');
  const normalizedRightAns = question.answer.split('').sort().join('');
  const isCorrect = submitted && normalizedUserAns === normalizedRightAns;

  const handleToggleOption = (key: string) => {
    if (submitted) return;
    if (question.type === 'multi') {
      setSelected((prev) =>
        prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
      );
    } else {
      setSelected([key]);
    }
  };

  const handleSubmit = async (directChoice?: string[]) => {
    const choice = directChoice ?? selected;
    if (submitted || choice.length === 0) return;
    const ansStr = [...choice].sort().join('');
    const ok = ansStr === normalizedRightAns;
    setSelected(choice);
    setSubmitted(true);

    const res = await submitAttempt({
      question_id: question.id,
      chapter_id: question.chapter_id,
      node_id: question.node_id,
      q_type: question.type,
      mode,
      user_answer: ansStr,
      is_correct: ok,
      duration_ms: Math.max(0, Date.now() - startedAt),
    });
    setSyncState(res.synced ? 'synced' : 'offline');
    if (res.progress && onProgressUpdated) {
      onProgressUpdated(question.id, res.progress);
    }
  };

  const handleStar = async () => {
    const next = !starred;
    setStarred(next);
    try {
      await toggleStar({
        question_id: question.id,
        chapter_id: question.chapter_id,
        q_type: question.type,
        node_id: question.node_id,
        starred: next,
      });
    } catch {
      setStarred(!next);
    }
  };

  useEffect(() => {
    if (!enableKeyboard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      const key = e.key.toUpperCase();
      if (!submitted) {
        if (question.type === 'tf') {
          if (key === 'T' || key === '1') handleSubmit(['T']);
          if (key === 'F' || key === '2') handleSubmit(['F']);
        } else {
          const map: Record<string, string> = {
            '1': 'A',
            '2': 'B',
            '3': 'C',
            '4': 'D',
            A: 'A',
            B: 'B',
            C: 'C',
            D: 'D',
          };
          const opt = map[key];
          if (opt && question.options[opt]) {
            if (question.type === 'single') {
              handleSubmit([opt]);
            } else {
              handleToggleOption(opt);
            }
          }
          if (key === 'ENTER' && selected.length > 0) {
            e.preventDefault();
            handleSubmit();
          }
        }
      } else if (key === 'ENTER' && onNext) {
        e.preventDefault();
        onNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enableKeyboard, submitted, question, selected, onNext]);

  const typeLabel =
    question.type === 'single'
      ? '单选题'
      : question.type === 'multi'
      ? '多选题'
      : '2023 教材精编判断';

  const status = question.progress?.status || 'unseen';
  const streak = question.progress?.streak || 0;

  const verbatimBadgeStyle =
    question.verbatim_status === '教材原话直出' || question.verbatim_status === '教材原话精编'
      ? { bg: 'var(--success-soft)', fg: 'var(--success)' }
      : question.verbatim_status === '权威文献拓展'
      ? { bg: 'var(--amber-soft)', fg: 'var(--amber)' }
      : { bg: 'var(--accent-soft)', fg: 'var(--accent)' };

  return (
    <div
      className="rounded-xl p-5 sm:p-6 transition-colors"
      style={{
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border)',
        boxShadow: 'var(--shadow-card)',
      }}
    >
      {/* Top metadata row */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {indexLabel && (
            <span
              className="font-semibold tabular-nums px-2 py-0.5 rounded"
              style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink-secondary)' }}
            >
              {indexLabel}
            </span>
          )}
          <span
            className="font-medium px-2 py-0.5 rounded"
            style={{
              backgroundColor: question.type === 'tf' ? 'var(--accent-soft)' : 'var(--bg-subtle)',
              color: question.type === 'tf' ? 'var(--accent)' : 'var(--ink-secondary)',
            }}
          >
            {typeLabel}
          </span>
          {question.trap_type && (
            <span
              className="px-2 py-0.5 rounded"
              style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink-muted)' }}
            >
              {question.trap_type}
            </span>
          )}
          {question.first_pass?.was_wrong_2023 && (
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded font-medium"
              style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--highlight-red)' }}
            >
              <History className="w-3 h-3" strokeWidth={1.75} />
              首刷曾错
            </span>
          )}
          {status === 'mastered' && (
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded font-medium"
              style={{ backgroundColor: 'var(--success-soft)', color: 'var(--success)' }}
            >
              <CheckCircle2 className="w-3 h-3" strokeWidth={1.75} />
              已稳固（连对 {streak} 次）
            </span>
          )}
          {status === 'weak' && (
            <span
              className="px-2 py-0.5 rounded font-medium tabular-nums"
              style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--highlight-red)' }}
            >
              薄弱待消（连对 {streak} 次，满 2 次出栈）
            </span>
          )}
          {status === 'learning' && (
            <span
              className="px-2 py-0.5 rounded tabular-nums"
              style={{ backgroundColor: 'var(--amber-soft)', color: 'var(--amber)' }}
            >
              巩固中（连对 {streak} 次）
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleStar}
          className="p-1.5 rounded-lg transition-colors cursor-pointer"
          style={{
            color: starred ? 'var(--amber)' : 'var(--ink-muted)',
            backgroundColor: starred ? 'var(--amber-soft)' : 'transparent',
          }}
          title={starred ? '取消收藏' : '收藏本题'}
          aria-label={starred ? '取消收藏' : '收藏本题'}
        >
          <Bookmark
            className="w-4 h-4"
            strokeWidth={1.75}
            fill={starred ? 'currentColor' : 'none'}
          />
        </button>
      </div>

      {/* Stem */}
      <div
        className="text-[16px] sm:text-[17px] font-medium leading-relaxed mb-4"
        style={{ color: 'var(--ink)' }}
      >
        {question.stem}
      </div>

      {/* Options */}
      <div className={question.type === 'tf' ? 'grid grid-cols-2 gap-3' : 'space-y-2.5'}>
        {optionEntries.map(([key, text]) => {
          const isPicked = selected.includes(key);
          const isRightOpt = question.answer.includes(key);

          let bg = 'var(--bg-surface)';
          let borderColor = 'var(--border)';
          let textColor = 'var(--ink)';
          let badgeBg = 'var(--bg-subtle)';
          let badgeColor = 'var(--ink-secondary)';

          if (!submitted && isPicked) {
            bg = 'var(--accent-soft)';
            borderColor = 'var(--accent)';
            badgeBg = 'var(--accent)';
            badgeColor = '#FFFFFF';
          } else if (submitted) {
            if (isRightOpt) {
              bg = 'var(--success-soft)';
              borderColor = 'var(--success)';
              textColor = 'var(--ink)';
              badgeBg = 'var(--success)';
              badgeColor = '#FFFFFF';
            } else if (isPicked && !isRightOpt) {
              bg = 'var(--danger-soft)';
              borderColor = 'var(--danger)';
              badgeBg = 'var(--danger)';
              badgeColor = '#FFFFFF';
            }
          }

          return (
            <button
              key={key}
              type="button"
              disabled={submitted}
              onClick={() => {
                if (question.type === 'multi') {
                  handleToggleOption(key);
                } else {
                  handleSubmit([key]);
                }
              }}
              className="w-full text-left rounded-lg px-3.5 py-3 flex items-start gap-3 transition-colors cursor-pointer disabled:cursor-default"
              style={{
                backgroundColor: bg,
                border: `1px solid ${borderColor}`,
                color: textColor,
              }}
            >
              <span
                className="shrink-0 w-6 h-6 rounded-md text-xs font-semibold flex items-center justify-center mt-0.5 tabular-nums"
                style={{ backgroundColor: badgeBg, color: badgeColor }}
              >
                {submitted && isRightOpt ? (
                  <Check className="w-3.5 h-3.5" strokeWidth={2.2} />
                ) : submitted && isPicked && !isRightOpt ? (
                  <X className="w-3.5 h-3.5" strokeWidth={2.2} />
                ) : (
                  key
                )}
              </span>
              <span className="text-[15px] leading-relaxed flex-1">{text}</span>
            </button>
          );
        })}
      </div>

      {/* Multi-choice submit button */}
      {!submitted && question.type === 'multi' && (
        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
            多选题：已选 {selected.length ? [...selected].sort().join('') : '无'}
          </span>
          <button
            type="button"
            disabled={selected.length === 0}
            onClick={() => handleSubmit()}
            className="px-4 py-2 rounded-lg text-sm font-medium text-white transition-opacity cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            确认提交
          </button>
        </div>
      )}

      {/* Post-submit Feedback: Textbook Verbatim Source + Explanation */}
      {submitted && (
        <div
          className="mt-5 pt-4 space-y-3.5"
          style={{ borderTop: '1px solid var(--border)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold">
              {isCorrect ? (
                <>
                  <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--success)' }} />
                  <span style={{ color: 'var(--success)' }}>回答正确</span>
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4" style={{ color: 'var(--danger)' }} />
                  <span style={{ color: 'var(--danger)' }}>
                    回答有误，正确答案：
                    {question.type === 'tf'
                      ? question.answer === 'T'
                        ? '正确'
                        : '错误'
                      : question.answer}
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs" style={{ color: 'var(--ink-muted)' }}>
              {syncState === 'synced' && (
                <span className="inline-flex items-center gap-1" style={{ color: 'var(--success)' }}>
                  <CloudCheck className="w-3.5 h-3.5" strokeWidth={1.75} />
                  已云端同步
                </span>
              )}
              {syncState === 'offline' && (
                <span className="inline-flex items-center gap-1" style={{ color: 'var(--amber)' }}>
                  <CloudOff className="w-3.5 h-3.5" strokeWidth={1.75} />
                  离线已暂存
                </span>
              )}
              {question.source_quiz && (
                <span>
                  {question.source_quiz}
                  {question.source_no ? ` 第${question.source_no}题` : ''}
                </span>
              )}
            </div>
          </div>

          {/* Dedicated 2023 Textbook Verbatim Box for ALL Question Types */}
          {question.verbatim_ref && (
            <div
              className="rounded-lg px-4 py-3 space-y-1.5"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                border: '1px solid var(--border)',
              }}
            >
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded font-semibold"
                  style={{ backgroundColor: verbatimBadgeStyle.bg, color: verbatimBadgeStyle.fg }}
                >
                  <BookOpen className="w-3 h-3" strokeWidth={1.75} />
                  {question.verbatim_status || '2023 教材原话'}
                </span>
                {question.page_ref && (
                  <span className="font-medium tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                    {question.page_ref}
                  </span>
                )}
              </div>
              <p
                className="m-0 text-sm font-serif-quote leading-[1.8]"
                style={{ color: 'var(--ink)' }}
              >
                <ClozeText text={question.verbatim_ref} clozeMode={false} />
              </p>
            </div>
          )}

          {/* Core explanation */}
          <div className="text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            <span className="font-semibold mr-1.5" style={{ color: 'var(--ink)' }}>
              答题解析：
            </span>
            {question.explanation}
          </div>

          {/* Dual-track Errata or Legacy Notice */}
          {(question.errata_note || question.legacy_note) && (
            <div
              className="rounded-lg px-3.5 py-2.5 text-xs leading-relaxed flex items-start gap-2"
              style={{
                backgroundColor: 'var(--amber-soft)',
                border: '1px solid var(--border)',
                color: 'var(--amber)',
              }}
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
              <div className="space-y-1">
                {question.errata_note && (
                  <div>
                    <strong>【平台勘误】</strong>
                    {question.errata_note}
                  </div>
                )}
                {question.legacy_note && (
                  <div>
                    <strong>【2023 双轨提示】</strong>
                    {question.legacy_note}
                  </div>
                )}
              </div>
            </div>
          )}

          {onNext && (
            <div className="pt-1 flex justify-end">
              <button
                type="button"
                onClick={onNext}
                className="px-4 py-2 rounded-lg text-sm font-medium text-white cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                下一题（Enter）
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
