<script lang="ts">
	import { enhance } from '$app/forms';

	let { form } = $props();
	let submitting = $state(false);
</script>

<main>
	<div class="login-card">
		<h1>Phase6 Login</h1>

		{#if form?.error}
			<p class="error">{form.error}</p>
		{/if}

		<form method="POST" use:enhance={() => { submitting = true; return async ({ result, update }) => { await update(); if (result.type !== 'redirect') { submitting = false; } }; }}>
			<label>
				E-Mail
				<input
					type="email"
					name="username"
					defaultValue={form?.username ?? ''}
					required
					autocomplete="email"
				/>
			</label>

			<label>
				Passwort
				<input type="password" name="password" required autocomplete="current-password" />
			</label>

			<button type="submit" disabled={submitting}>
				{#if submitting}Anmeldung...{:else}Anmelden{/if}
			</button>
		</form>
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

	.login-card {
		background: white;
		padding: 2rem;
		border-radius: 8px;
		box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
		width: 100%;
		max-width: 400px;
	}

	h1 {
		margin: 0 0 1.5rem;
		font-size: 1.5rem;
	}

	label {
		display: block;
		margin-bottom: 1rem;
		font-size: 0.9rem;
		font-weight: 500;
	}

	input {
		display: block;
		width: 100%;
		padding: 0.5rem;
		margin-top: 0.25rem;
		border: 1px solid #ccc;
		border-radius: 4px;
		font-size: 1rem;
		box-sizing: border-box;
	}

	button {
		width: 100%;
		padding: 0.75rem;
		background: #1976d2;
		color: white;
		border: none;
		border-radius: 4px;
		font-size: 1rem;
		cursor: pointer;
		margin-top: 0.5rem;
	}

	button:hover:not(:disabled) {
		background: #1565c0;
	}

	button:disabled {
		opacity: 0.7;
		cursor: default;
	}

	.error {
		background: #ffebee;
		color: #c62828;
		padding: 0.75rem;
		border-radius: 4px;
		margin-bottom: 1rem;
		font-size: 0.9rem;
	}
</style>
