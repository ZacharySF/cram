/**
 * The New quiz sheet's form: the settings as the sheet holds them, a kind switch, what stops Write, the request it
 * sends and the one line beside Write that says what is about to be written. Plain functions, so the sheet's markup
 * can change without changing what reaches the server.
 */
import type { Course, Effort, QuestionKind, QuizConfig, QuizKind } from './api/bindings.ts';
import { DIFFICULTIES, QUESTION_KINDS, defaultQuizConfig, maxQuizCount, quizKindLabel, setQuizCount } from './model.ts';

/**
 * The sheet's state. `cfg` is the quiz as it will be sent, except for the parts the sheet keeps apart: the time
 * limit (`limited`, and `limit` minutes, kept while it is off so turning it back on finds them), the writer's effort,
 * and `fixed`, the number of questions when it isn't Auto (kept while Auto is on, so switching back finds it).
 */
export type QuizForm = { cfg: QuizConfig; limited: boolean; limit: number; effort: Effort; fixed: number };

/**
 * The sheet opened on `start` (a kind's defaults, or a prefilled quiz such as the plan's mini mock). Without `timers`
 * (the No timers comfort setting, or Calm mode) it never starts with a time limit.
 */
export function quizForm(start: QuizConfig, timers = true): QuizForm {
	return {
		cfg: structuredClone(start),
		limited: timers && start.timeLimitMin !== null,
		limit: start.timeLimitMin ?? 20,
		effort: start.effort ?? 'normal',
		fixed: start.autoCount ? setQuizCount(start.kind) : start.count
	};
}

/** Another kind: its defaults, keeping the scope (a mock exam takes the whole course), the note and the effort. */
export function withKind(f: QuizForm, kind: QuizKind, course: Course, timers = true): QuizForm {
	const d = defaultQuizConfig(kind, f.cfg.unitIds, course);
	return {
		cfg: { ...d, instructions: f.cfg.instructions },
		limited: timers && d.timeLimitMin !== null,
		limit: d.timeLimitMin ?? f.limit,
		effort: f.effort,
		fixed: setQuizCount(kind)
	};
}

export function toggleQuestionKind(kinds: readonly QuestionKind[], k: QuestionKind): QuestionKind[] {
	return kinds.includes(k) ? kinds.filter((x) => x !== k) : [...kinds, k];
}

/** What stops Write: a checkpoint, placement or pretest with no unit, or no question type picked. */
export function blocker(cfg: QuizConfig): 'scope' | 'kinds' | null {
	if ((cfg.kind === 'checkpoint' || cfg.kind === 'placement' || cfg.kind === 'pretest') && cfg.unitIds.length === 0) return 'scope';
	return cfg.kinds.length ? null : 'kinds';
}

/** The quiz to create. Auto: the writer plans as many as the units need, at most the kind's most. */
export function quizRequest(f: QuizForm): QuizConfig {
	const count = f.cfg.autoCount ? maxQuizCount(f.cfg.kind) : f.fixed;
	return { ...structuredClone(f.cfg), count, effort: f.effort, timeLimitMin: f.limited ? Math.max(1, Math.round(f.limit)) : null };
}

/** One line for beside Write: kind · scope · length · types · difficulty · minutes, or what is still missing. */
export function quizSummary(f: QuizForm, unitTitle: (id: string) => string): string {
	const { cfg } = f;
	const kind = quizKindLabel(cfg.kind);
	const missing = blocker(cfg);
	if (missing === 'scope') return `${kind} · Pick a unit first`;
	if (missing === 'kinds') return `${kind} · Pick a question type`;
	const n = cfg.unitIds.length;
	const scope = (n === 0 ? 'Whole course' : n === 1 ? unitTitle(cfg.unitIds[0]) : `${n} units`) + (n && cfg.includePrereqs ? ' + earlier' : '');
	const length = cfg.autoCount ? 'Auto length' : `${f.fixed} questions`;
	const types = cfg.kinds.length === 1 ? (QUESTION_KINDS.find((k) => k.value === cfg.kinds[0])?.label ?? cfg.kinds[0]) : `${cfg.kinds.length} types`;
	const level = DIFFICULTIES.find((d) => d.value === cfg.difficulty)?.label ?? cfg.difficulty;
	const time = f.limited ? [`${Math.max(1, Math.round(f.limit))} min`] : [];
	return [kind, scope, length, types, level, ...time].join(' · ');
}
