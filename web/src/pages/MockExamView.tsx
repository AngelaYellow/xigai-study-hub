import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import type { ChapterDetail, StudyQuestion } from '../types';
import { saveMockExam, submitAttempt, type FullBankResponse } from '../lib/api';

interface MockExamViewProps {
  chapter: ChapterDetail;
  fullBank: FullBankResponse | null;
  onExamCompleted: () => void;
}

function sampleArray<T>(arr: T[], count: number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.min(count, copy.length));
}

export function MockExamView({ chapter, fullBank, onExamCompleted }: MockExamViewProps) {
  const [stage, setStage] = useState<'setup' | 'running' | 'result'>('setup');
  const [examQuestions, setExamQuestions] = useState<StudyQuestion[]>([]);
  const [examScope, setExamScope] = useState<string>(chapter.chapter_id);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [elapsedSec, setElapsedSec] = useState(0);
  const [examTitle, setExamTitle] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (stage !== 'running') return;
    const timer = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [stage]);

  const startExam = (preset: 'final_100' | 'weak_sprint' | 'chapter_standard') => {
    const allQs = (fullBank?.questions || chapter.questions).filter((q) => !q.is_legacy_removed);
    let picked: StudyQuestion[] = [];
    if (preset === 'final_100') {
      const s = allQs.filter((q) => q.type === 'single');
      const m = allQs.filter((q) => q.type === 'multi');
      const tf = allQs.filter((q) => q.type === 'tf');
      picked = [...sampleArray(s, 30), ...sampleArray(m, 20), ...sampleArray(tf, 30)];
      setExamScope('all_18_chapters');
      setExamTitle(`全书 18 章期末全真模拟卷（${picked.length}题，满分 100 分）`);
    } else if (preset === 'weak_sprint') {
      const weakQs = allQs.filter((q) => q.progress.status === 'weak');
      picked = sampleArray(weakQs.length > 0 ? weakQs : allQs, 40);
      setExamScope('weak_sprint');
      setExamTitle(`全书薄弱题限时突击卷（${picked.length}题）`);
    } else {
      const s = chapter.questions.filter((q) => q.type === 'single');
      const m = chapter.questions.filter((q) => q.type === 'multi');
      const tf = chapter.questions.filter((q) => q.type === 'tf');
      picked = [...sampleArray(s, 12), ...sampleArray(m, 10), ...sampleArray(tf, 10)];
      setExamScope(chapter.chapter_id);
      setExamTitle(`${chapter.title} 章节模拟卷（${picked.length}题）`);
    }
    setExamQuestions(picked);
    setAnswers({});
    setElapsedSec(0);
    setStage('running');
  };

  const toggleAns = (q: StudyQuestion, key: string) => {
    setAnswers((prev) => {
      const curr = prev[q.id] || [];
      if (q.type === 'multi') {
        return {
          ...prev,
          [q.id]: curr.includes(key) ? curr.filter((x) => x !== key) : [...curr, key],
        };
      }
      return { ...prev, [q.id]: [key] };
    });
  };

  const handleSubmitExam = async () => {
    setSaving(true);
    let score = 0;
    let maxScore = 0;
    let correctCount = 0;
    const wrongIds: string[] = [];
    const breakdown: Record<string, { total: number; correct: number }> = {
      single: { total: 0, correct: 0 },
      multi: { total: 0, correct: 0 },
      tf: { total: 0, correct: 0 },
    };

    for (const q of examQuestions) {
      const weight = q.type === 'multi' ? 2 : 1;
      maxScore += weight;
      breakdown[q.type].total += 1;
      const userStr = [...(answers[q.id] || [])].sort().join('');
      const rightStr = q.answer.split('').sort().join('');
      const ok = userStr === rightStr;
      if (ok) {
        score += weight;
        correctCount += 1;
        breakdown[q.type].correct += 1;
      } else {
        wrongIds.push(q.id);
      }

      // Sync every exam attempt to backend so wrong answers immediately enter the weakness pool
      await submitAttempt({
        question_id: q.id,
        chapter_id: q.chapter_id,
        node_id: q.node_id,
        q_type: q.type,
        mode: 'exam',
        user_answer: userStr || '未作答',
        is_correct: ok,
      });
    }

    await saveMockExam({
      title: examTitle,
      chapter_scope: examScope,
      total_questions: examQuestions.length,
      correct_count: correctCount,
      score,
      max_score: maxScore,
      duration_sec: elapsedSec,
      breakdown,
      wrong_ids: wrongIds,
    }).catch(() => {});

    setSaving(false);
    setStage('result');
    onExamCompleted();
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (stage === 'setup') {
    const totalWeakGlobal = (fullBank?.questions || []).filter((q) => q.progress.status === 'weak').length;
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-xl font-bold" style={{ color: 'var(--ink)' }}>
            全真模拟考场
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--ink-secondary)' }}>
            按期末真实客观题分值计分（单选 1 分、多选 2 分、判断 1 分），交卷后自动评分、存入云端战绩，并将所有错题自动压入薄弱强化队列。
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div
            className="rounded-xl p-5 flex flex-col justify-between space-y-4"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1.5px solid var(--accent)' }}
          >
            <div className="space-y-1.5">
              <div className="text-base font-bold" style={{ color: 'var(--accent)' }}>
                全书 100 分期末全真卷
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                跨全书 18 章随机抽取 30 道单选（30分）、20 道多选（40分）、30 道 2023 教材判断（30分），共 80 题满分 100 分，已自动过滤旧教材删除题。
              </p>
            </div>
            <button
              type="button"
              onClick={() => startExam('final_100')}
              className="w-full py-2.5 rounded-lg text-sm font-medium text-white cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              开始 100 分期末模拟
            </button>
          </div>

          <div
            className="rounded-xl p-5 flex flex-col justify-between space-y-4"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
          >
            <div className="space-y-1.5">
              <div className="text-base font-semibold" style={{ color: 'var(--ink)' }}>
                全书薄弱题突击卷（最多 40 题）
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                专抽全书当前 {totalWeakGlobal} 道薄弱题进行闭卷限时压测，检验错题是否真正消化。
              </p>
            </div>
            <button
              type="button"
              onClick={() => startExam('weak_sprint')}
              className="w-full py-2.5 rounded-lg text-sm font-medium text-white cursor-pointer"
              style={{ backgroundColor: 'var(--highlight-red)' }}
            >
              开始薄弱题突击考
            </button>
          </div>

          <div
            className="rounded-xl p-5 flex flex-col justify-between space-y-4"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
          >
            <div className="space-y-1.5">
              <div className="text-base font-semibold" style={{ color: 'var(--ink)' }}>
                当前章专项测验（{chapter.title}）
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                针对当前章节随机抽取单选、多选与 2023 精编判断题，适合学完一章后立刻摸底。
              </p>
            </div>
            <button
              type="button"
              onClick={() => startExam('chapter_standard')}
              className="w-full py-2.5 rounded-lg text-sm font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                border: '1px solid var(--border-strong)',
                color: 'var(--ink)',
              }}
            >
              开始当前章模拟考
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (stage === 'running') {
    const answeredCount = Object.values(answers).filter((v) => v.length > 0).length;
    return (
      <div className="max-w-3xl mx-auto space-y-5 pb-20">
        {/* Sticky Exam Top Bar */}
        <div
          className="sticky top-0 z-20 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-strong)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div className="text-sm font-semibold" style={{ color: 'var(--ink)' }}>
            {examTitle}
          </div>
          <div className="flex items-center gap-4 text-xs tabular-nums">
            <span style={{ color: 'var(--ink-secondary)' }}>
              已答 {answeredCount} / {examQuestions.length}
            </span>
            <span className="inline-flex items-center gap-1 font-semibold" style={{ color: 'var(--accent)' }}>
              <Clock className="w-3.5 h-3.5" />
              {formatTime(elapsedSec)}
            </span>
            <button
              type="button"
              disabled={saving}
              onClick={handleSubmitExam}
              className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-white cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {saving ? '批改并同步中...' : '交卷判分'}
            </button>
          </div>
        </div>

        <div className="space-y-4">
          {examQuestions.map((q, idx) => {
            const picked = answers[q.id] || [];
            const opts =
              q.type === 'tf'
                ? [
                    ['T', '正确'],
                    ['F', '错误'],
                  ]
                : Object.entries(q.options);
            const label = q.type === 'single' ? '单选 1分' : q.type === 'multi' ? '多选 2分' : '判断 1分';

            return (
              <div
                key={q.id}
                className="rounded-xl p-5 space-y-3"
                style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
              >
                <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--ink-muted)' }}>
                  <span className="font-semibold tabular-nums">第 {idx + 1} 题</span>
                  <span>{label}</span>
                </div>
                <div className="text-[15px] font-medium leading-relaxed" style={{ color: 'var(--ink)' }}>
                  {q.stem}
                </div>
                <div className={q.type === 'tf' ? 'grid grid-cols-2 gap-2.5' : 'space-y-2'}>
                  {opts.map(([k, v]) => {
                    const isOn = picked.includes(k);
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => toggleAns(q, k)}
                        className="w-full text-left rounded-lg px-3 py-2.5 flex items-start gap-2.5 text-sm cursor-pointer transition-colors"
                        style={{
                          backgroundColor: isOn ? 'var(--accent-soft)' : 'var(--bg-paper)',
                          border: `1px solid ${isOn ? 'var(--accent)' : 'var(--border)'}`,
                          color: 'var(--ink)',
                        }}
                      >
                        <span
                          className="shrink-0 w-5 h-5 rounded text-xs font-semibold flex items-center justify-center mt-0.5"
                          style={{
                            backgroundColor: isOn ? 'var(--accent)' : 'var(--bg-subtle)',
                            color: isOn ? '#FFFFFF' : 'var(--ink-secondary)',
                          }}
                        >
                          {k}
                        </span>
                        <span>{v}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Result View
  let score = 0;
  let maxScore = 0;
  let correctCnt = 0;
  for (const q of examQuestions) {
    const w = q.type === 'multi' ? 2 : 1;
    maxScore += w;
    const u = [...(answers[q.id] || [])].sort().join('');
    if (u === q.answer.split('').sort().join('')) {
      score += w;
      correctCnt += 1;
    }
  }
  const pct = maxScore ? Math.round((score / maxScore) * 100) : 0;

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-16">
      <div
        className="rounded-xl p-6 flex flex-wrap items-center justify-between gap-4"
        style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--accent)' }}>
            <ClipboardCheck className="w-4 h-4" />
            模拟考成绩已同步至云端
          </div>
          <div className="text-3xl font-bold tabular-nums" style={{ color: pct >= 90 ? 'var(--success)' : 'var(--ink)' }}>
            {score} 分（满分 {maxScore} 分）
            <span className="text-base font-medium ml-2" style={{ color: 'var(--ink-muted)' }}>
              正确率 {pct}%，答对 {correctCnt} 题（共 {examQuestions.length} 题），用时 {formatTime(elapsedSec)}
            </span>
          </div>
          <p className="text-xs m-0" style={{ color: 'var(--ink-muted)' }}>
            本次所有答错题目已自动压入「薄弱错题强化池」，需后续连对 2 次方可移出。
          </p>
        </div>

        <button
          type="button"
          onClick={() => setStage('setup')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium text-white cursor-pointer"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <RotateCcw className="w-4 h-4" />
          再考一套
        </button>
      </div>

      {/* Review List (Wrongs first!) */}
      <div className="space-y-3">
        <h2 className="text-base font-semibold" style={{ color: 'var(--ink)' }}>
          逐题复盘（错题置顶）
        </h2>
        {[...examQuestions]
          .sort((a, b) => {
            const aOk = [...(answers[a.id] || [])].sort().join('') === a.answer.split('').sort().join('');
            const bOk = [...(answers[b.id] || [])].sort().join('') === b.answer.split('').sort().join('');
            return Number(aOk) - Number(bOk);
          })
          .map((q, i) => {
            const userStr = [...(answers[q.id] || [])].sort().join('') || '未选';
            const ok = userStr === q.answer.split('').sort().join('');
            return (
              <div
                key={q.id}
                className="rounded-xl p-4 space-y-2 text-sm"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  border: `1px solid ${ok ? 'var(--border)' : 'var(--danger)'}`,
                }}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: ok ? 'var(--success)' : 'var(--danger)' }}>
                    {ok ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                    {ok ? '正确' : `错误（你选：${userStr}，正解：${q.answer === 'T' ? '正确' : q.answer === 'F' ? '错误' : q.answer}）`}
                  </span>
                  <span style={{ color: 'var(--ink-muted)' }}>#{i + 1}</span>
                </div>
                <div className="font-medium" style={{ color: 'var(--ink)' }}>{q.stem}</div>
                <div className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                  <strong>解析：</strong>{q.explanation}
                </div>
              </div>
            );
          })}
      </div>
    </div>
  );
}
