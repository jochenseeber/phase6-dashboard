<script lang="ts">
	import { browser } from '$app/environment';
	import type { DailyActivity } from '$lib/server/phase6/types';

	let { data } = $props();
	const validTabs = ['today', 'yesterday', 'week'] as const;
	type Tab = (typeof validTabs)[number];
	let tab: Tab = $state(
		browser ? (validTabs.find((t) => t === new URLSearchParams(window.location.search).get('tab')) ?? 'week') : 'week'
	);

	$effect(() => {
		if (!browser) return;
		const url = new URL(window.location.href);
		if (tab === 'week') {
			url.searchParams.delete('tab');
		} else {
			url.searchParams.set('tab', tab);
		}
		history.replaceState(null, '', url);
	});

	function firstName(fullName: string): string {
		const parts = fullName.split(' ');
		return parts.length > 1 ? parts.slice(1).join(' ') : parts[0];
	}

	type DayStatus = 'done' | 'pending' | 'inactive';

	function dayActivity(activity: DailyActivity[], offset: number): { learned: number; due: number } {
		const day = activity.at(-(offset + 1));
		if (!day) return { learned: 0, due: 0 };
		const due = Math.min(day.totalDueCards, day.tthLimit);
		return { learned: day.dueCards, due };
	}

	function dayStatus(activity: DailyActivity[], offset: number): DayStatus {
		const { learned, due } = dayActivity(activity, offset);
		if (due === 0 && learned === 0) return 'inactive';
		if (due === 0 || learned >= due) return 'done';
		return 'pending';
	}

	function weekStats(activity: DailyActivity[]): { learned: number; required: number } {
		const last7 = activity.slice(-7);
		const learned = last7.reduce((sum, d) => sum + d.dueCards, 0);
		const top5Limits = last7
			.map((d) => d.tthLimit)
			.sort((a, b) => b - a)
			.slice(0, 5);
		const required = top5Limits.reduce((sum, v) => sum + v, 0);
		return { learned, required };
	}

	function weekStatus(activity: DailyActivity[]): DayStatus {
		const stats = weekStats(activity);
		if (stats.required === 0 && stats.learned === 0) return 'inactive';
		if (stats.learned >= stats.required) return 'done';
		return 'pending';
	}
</script>

<svelte:head>
	<title>Phase6 Lernübersicht</title>
</svelte:head>

<main>
	<div class="header">
		<h1>Phase6 Lernübersicht</h1>
		<form method="POST" action="/logout">
			<button type="submit" class="logout">Abmelden</button>
		</form>
	</div>

	<div class="tabs">
		<button class="tab" class:active={tab === 'week'} onclick={() => tab = 'week'}>Letzte 7 Tage</button>
		<button class="tab" class:active={tab === 'today'} onclick={() => tab = 'today'}>Heute</button>
		<button class="tab" class:active={tab === 'yesterday'} onclick={() => tab = 'yesterday'}>Gestern</button>
	</div>

	{#if data.loadErrors.length > 0}
		<p class="warning">Aktivitätsdaten konnten nicht geladen werden: {data.loadErrors.join(', ')}</p>
	{/if}

	<div class="overview">
		{#each data.dashboard as { child, subjects }}
			{@const dayOffset = tab === 'today' ? 0 : tab === 'yesterday' ? 1 : -1}
			{@const activeSubjects = dayOffset >= 0
				? subjects.filter((s) => dayStatus(s.activity, dayOffset) !== 'inactive')
				: subjects.filter((s) => weekStatus(s.activity) !== 'inactive')}
			{@const total = activeSubjects.length}
			{@const doneCount = dayOffset >= 0
				? activeSubjects.filter((s) => dayStatus(s.activity, dayOffset) === 'done').length
				: activeSubjects.filter((s) => weekStatus(s.activity) === 'done').length}
			<a
				class="summary-card"
				class:done={doneCount === total}
				class:pending={doneCount !== total}
				href={doneCount !== total && child.id === data.userId
					? 'https://lernen.phase-6.de/v2/#/home'
					: `https://lernen.phase-6.de/v2/#/reports/${child.id}/list`}
				target="_blank"
				rel="noopener"
			>
				<span class="summary-name">{firstName(child.name)}</span>
				<span class="summary-count">{doneCount} / {total}</span>
			</a>
		{/each}
	</div>

	{#each data.dashboard as { child, subjects }}
		<section class="child">
			<h2>{firstName(child.name)}</h2>
			<div class="grid">
				{#each subjects as subject}
					{#if tab === 'today' || tab === 'yesterday'}
						{@const offset = tab === 'today' ? 0 : 1}
						{@const status = dayStatus(subject.activity, offset)}
						{@const day = dayActivity(subject.activity, offset)}
						<a
							class="tile"
							class:done={status === 'done'}
							class:pending={status === 'pending'}
							class:inactive={status === 'inactive'}
							href={tab === 'today' && status === 'pending' && child.id === data.userId
								? 'https://lernen.phase-6.de/v2/#/home'
								: `https://lernen.phase-6.de/v2/#/reports/${child.id}/list`}
							target="_blank"
							rel="noopener"
						>
							<h3>{subject.name}</h3>
								<p class="counts">
								<span class="learned">{day.learned}</span>
								/
								<span class="due">{day.due}</span>
							</p>
							{#if tab === 'today'}
								<p class="practice">Fällig: {subject.cardCounts.PRACTICE}</p>
							{/if}
						</a>
					{:else}
						{@const stats = weekStats(subject.activity)}
						{@const status = weekStatus(subject.activity)}
						<a
							class="tile"
							class:done={status === 'done'}
							class:pending={status === 'pending'}
							class:inactive={status === 'inactive'}
							href={status === 'pending' && child.id === data.userId
								? 'https://lernen.phase-6.de/v2/#/home'
								: `https://lernen.phase-6.de/v2/#/reports/${child.id}/list`}
							target="_blank"
							rel="noopener"
						>
							<h3>{subject.name}</h3>
								<p class="counts">
								<span class="learned">{stats.learned}</span>
								/
								<span class="due">{stats.required}</span>
							</p>
						</a>
					{/if}
				{/each}
			</div>
		</section>
	{/each}
</main>

<style>
	:global(body) {
		font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
		margin: 0;
		padding: 1rem;
		background: #f5f5f5;
		color: #333;
	}

	main {
		max-width: 1200px;
		margin: 0 auto;
	}

	.header {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		margin-bottom: 1rem;
	}

	h1 {
		margin: 0;
	}

	.logout {
		background: none;
		border: none;
		color: #666;
		font-size: 0.9rem;
		cursor: pointer;
		padding: 0.25rem 0.5rem;
	}

	.logout:hover {
		color: #333;
	}

	.tabs {
		display: flex;
		gap: 1.5rem;
		margin-bottom: 1.5rem;
	}

	.tab {
		background: none;
		border: none;
		padding: 0.25rem 0;
		font-size: 1rem;
		color: #666;
		cursor: pointer;
		border-bottom: 2px solid transparent;
	}

	.tab.active {
		color: #333;
		font-weight: 600;
		border-bottom-color: #333;
	}

	.warning {
		background: #fff3e0;
		color: #e65100;
		padding: 0.75rem;
		border-radius: 4px;
		margin-bottom: 1rem;
		font-size: 0.9rem;
	}

	.overview {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
		gap: 0.5rem;
		margin-bottom: 2rem;
	}

	.summary-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		padding: 0.75rem;
		border-radius: 6px;
		color: white;
		text-decoration: none;
		transition: opacity 0.15s;
	}

	.summary-card:hover {
		opacity: 0.85;
	}

	.summary-card.done {
		background: #2e7d32;
	}

	.summary-card.pending {
		background: #c62828;
	}

	.summary-name {
		font-size: 1rem;
		font-weight: 600;
		margin-bottom: 0.25rem;
	}

	.summary-count {
		font-size: 1.5rem;
		font-weight: bold;
	}

	.child {
		margin-bottom: 2rem;
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
		gap: 0.5rem;
	}

	.tile {
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		padding: 0.75rem;
		border-radius: 6px;
		min-height: 4rem;
		color: white;
		text-decoration: none;
		transition: opacity 0.15s;
	}

	.tile:hover {
		opacity: 0.85;
	}

	.tile.done {
		background: #2e7d32;
	}

	.tile.pending {
		background: #c62828;
	}

	.tile.inactive {
		background: #9e9e9e;
	}

	.tile h3 {
		margin: 0 0 0.15rem;
		font-size: 0.75rem;
		font-weight: normal;
		line-height: 1.2;
	}

	.counts {
		font-size: 1.1rem;
		font-weight: bold;
		margin: 0;
		text-align: right;
	}

	.practice {
		margin: 0;
		font-size: 0.75rem;
		opacity: 0.8;
		text-align: right;
	}
</style>
