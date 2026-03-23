<script lang="ts">
	import { page } from '$app/state';
</script>

<svelte:head>
	<title>Fehler {page.status}</title>
</svelte:head>

<main>
	<div class="error-card">
		<h1>{page.status}</h1>
		<p>{page.error?.message ?? 'Ein unbekannter Fehler ist aufgetreten.'}</p>
		<a href="/">Zurück zur Übersicht</a>
	</div>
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
		display: flex;
		justify-content: center;
		align-items: center;
		min-height: 80vh;
	}

	.error-card {
		text-align: center;
	}

	h1 {
		font-size: 3rem;
		margin: 0 0 0.5rem;
		color: #999;
	}

	p {
		font-size: 1.1rem;
		margin: 0 0 1.5rem;
	}

	a {
		color: #1976d2;
		text-decoration: none;
	}

	a:hover {
		text-decoration: underline;
	}
</style>
