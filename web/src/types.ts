export type QuestionType = 'single' | 'multi' | 'tf';
export type ProgressStatus = 'unseen' | 'weak' | 'learning' | 'mastered';

export interface ChapterSummary {
  id: string;
  num: number;
  short: string;
  title: string;
  pages: string;
  book_file: string;
  yunyu_total: number;
  yunyu_single: number;
  yunyu_multi: number;
  first_pass_wrong: number;
  first_pass_error_rate: number;
  legacy_count: number;
  errata_count: number;
  structured_ready: boolean;
  total_questions: number;
  tf_total: number;
  node_count: number;
  node_mastered_count: number;
  weak_count: number;
  learning_count: number;
  mastered_count: number;
  unseen_count: number;
  mastery_pct: number;
}

export interface MockExamRecord {
  id: number;
  title: string;
  chapter_scope: string;
  total_questions: number;
  correct_count: number;
  score: number;
  max_score: number;
  duration_sec: number;
  breakdown: Record<string, { total: number; correct: number }>;
  wrong_ids: string[];
  created_at: string;
}

export interface StudyBookmark {
  tab: 'study' | 'practice';
  chapter_id: string;
  chapter_title: string;
  view_mode: 'overview' | 'node';
  node_id: string;
  node_title: string;
  updated_at: string;
}

export interface OverviewResponse {
  summary: {
    total_chapters: number;
    ready_chapters: number;
    total_questions: number;
    yunyu_total: number;
    tf_total: number;
    weak_count: number;
    learning_count: number;
    mastered_count: number;
    unseen_count: number;
    errata_total: number;
    attempts_today: number;
  };
  bookmark?: StudyBookmark | null;
  chapters: ChapterSummary[];
  recent_exams: MockExamRecord[];
}

export interface MindmapChild {
  node_id: string;
  title: string;
  pages: string;
  branches: string[];
}

export interface MindmapSection {
  section_id: string;
  stage: string;
  title: string;
  pages: string;
  children: MindmapChild[];
}

export interface DirectoryJudgment {
  id: string;
  subject: string;
  hats: string[];
  page_ref: string;
  node_id: string;
  remember: string;
  dont_confuse: string;
}

export interface SubMindmapNode {
  label: string;
  badge?: string;
  children?: SubMindmapNode[];
}

export interface TaggedKeyPoint {
  tag: string;
  text: string;
}

export interface KnowledgePointItem {
  kp_id: string;
  logic_step?: string;
  priority?: '必考重点' | '高频考点' | '脉络理解' | string;
  kp_title: string;
  textbook_loc: string;
  key_points: (TaggedKeyPoint | string)[];
  verbatim_quote: string;
}

export interface ConfusionPair {
  dimension: string;
  left_term: string;
  left_desc: string;
  right_term: string;
  right_desc: string;
}

export interface NodeStudyState {
  node_id: string;
  chapter_id: string;
  cloze_mastered: number; // 0, 1, 2
  user_note: string;
  updated_at: string | null;
}

export interface KnowledgeNode {
  node_id: string;
  section_id: string;
  section_title: string;
  subsection_title: string;
  pages: string;
  logic_role: string;
  sub_mindmap: SubMindmapNode;
  knowledge_points: KnowledgePointItem[];
  confusion_pairs: ConfusionPair[];
  study_state: NodeStudyState;
  stats: {
    total: number;
    single: number;
    multi: number;
    tf: number;
    weak: number;
    learning: number;
    mastered: number;
  };
}

export interface QuestionProgress {
  question_id: string;
  chapter_id: string;
  node_id: string;
  q_type: QuestionType;
  attempts: number;
  wrong_count: number;
  streak: number;
  status: ProgressStatus;
  starred: number;
  last_user_answer: string;
  last_is_correct: number | null;
  last_attempted_at: string | null;
  next_review_at: string | null;
}

export interface StudyQuestion {
  id: string;
  chapter_id: string;
  original_chapter_id: string;
  rerouted: boolean;
  type: QuestionType;
  source: 'yunyu' | 'authored_2023';
  source_quiz: string;
  source_no: number | null;
  node_id: string;
  kp_id?: string;
  stem: string;
  options: Record<string, string>;
  answer: string;
  platform_answer: string | null;
  raw_platform_stem: string | null;
  errata_type: string | null;
  errata_note: string | null;
  legacy_note: string | null;
  is_legacy_removed: boolean;
  trap_type?: string;
  verbatim_status?: '教材原话直出' | '教材核心概括' | '权威文献拓展' | '教材原话精编' | string;
  page_ref?: string;
  verbatim_ref?: string;
  explanation: string;
  exam_focus: string;
  first_pass: {
    user_selected: string;
    was_wrong_platform: boolean;
    was_wrong_2023: boolean;
  } | null;
  progress: QuestionProgress;
}

export interface ChapterDetail {
  chapter_id: string;
  title: string;
  pages: string;
  overview: {
    chapter_thesis_lines: string[];
    mindmap_tree: MindmapSection[];
    directory_judgments: DirectoryJudgment[];
  };
  knowledge_nodes: KnowledgeNode[];
  questions: StudyQuestion[];
  stats: {
    total: number;
    single: number;
    multi: number;
    tf: number;
    nodes: number;
    directory_judgments: number;
  };
}

export interface ErrataItem {
  id: string;
  chapter_id: string;
  source_quiz: string;
  source_no: number | null;
  rerouted_from: string | null;
  errata_type: string | null;
  errata_note: string | null;
  legacy_note: string | null;
  is_legacy_removed: boolean;
  answer_2023: string;
  platform_answer: string;
}
