/**
 * One icon per plan item kind, shared by the plan, the cram session runner and its timeline. Drawn from lucide in the
 * app's square stroke; the label lives in model.ts (PLAN_KIND_LABEL).
 */
import GraduationCap from '@lucide/svelte/icons/graduation-cap';
import Layers from '@lucide/svelte/icons/layers';
import Flag from '@lucide/svelte/icons/flag';
import FileQuestion from '@lucide/svelte/icons/file-question';
import Repeat from '@lucide/svelte/icons/repeat';
import Moon from '@lucide/svelte/icons/moon';
import ScanSearch from '@lucide/svelte/icons/scan-search';
import BadgeCheck from '@lucide/svelte/icons/badge-check';
import Eye from '@lucide/svelte/icons/eye';
import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
import ScrollText from '@lucide/svelte/icons/scroll-text';
import Sunrise from '@lucide/svelte/icons/sunrise';
import FileCheck from '@lucide/svelte/icons/file-check';
import Coffee from '@lucide/svelte/icons/coffee';
import BookOpen from '@lucide/svelte/icons/book-open';
import PencilLine from '@lucide/svelte/icons/pencil-line';
import BookAlert from '@lucide/svelte/icons/book-alert';
import type { PlanItemKind } from '#lib/api/bindings.ts';

export const KIND_ICON = {
	learn: GraduationCap,
	notes: BookOpen,
	practice: PencilLine,
	review: Layers,
	checkpoint: Flag,
	mock: FileQuestion,
	consolidate: Repeat,
	rest: Moon,
	prime: ScanSearch,
	proveIt: BadgeCheck,
	onceOver: Eye,
	recap: RotateCcw,
	lastLook: ScrollText,
	warmup: Sunrise,
	miniMock: FileCheck,
	break: Coffee,
	shaky: BookAlert
} satisfies Record<PlanItemKind, unknown>;
