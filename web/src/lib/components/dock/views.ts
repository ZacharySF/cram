/**
 * Views the agent dock can show in a tab besides chats. A screen opens one with `ui.dock.open({ view: id })` (and a
 * size: `full` for the full-screen layout); the dock mounts `component` with the course's store and the dock's size,
 * so a view can lay itself out for a side column, half the window or the whole of it. `label` names its tab.
 */
import type { Component } from 'svelte';
import PrimingDock from '#lib/components/priming/PrimingDock.svelte';
import type { CourseStore } from '#lib/api/events.svelte.ts';
import type { DockSize } from '#lib/dock.svelte.ts';

export type DockViewProps = { store: CourseStore; size: DockSize };
export type DockViewDef = { label: string; component: Component<DockViewProps> };

export const DOCK_VIEWS = {
	priming: { label: 'Find what you know', component: PrimingDock }
} satisfies Record<string, DockViewDef>;
export type DockViewId = keyof typeof DOCK_VIEWS;
