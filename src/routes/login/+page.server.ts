import { fail, redirect } from '@sveltejs/kit';
import { Phase6Client } from '$lib/server/phase6/client';
import { setCredentials } from '$lib/server/session';
import { getCookieSecret } from '$lib/server/env';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ request, cookies, platform }) => {
		const formData = await request.formData();
		const username = formData.get('username')?.toString()?.trim() ?? '';
		const password = formData.get('password')?.toString() ?? '';

		if (!username || !password) {
			return fail(400, { username, error: 'Bitte E-Mail und Passwort eingeben.' });
		}

		const client = new Phase6Client({ username, password });

		try {
			await client.authenticate();
		} catch {
			return fail(401, { username, error: 'Anmeldung fehlgeschlagen. Bitte Zugangsdaten prüfen.' });
		}

		const secret = getCookieSecret(platform);
		await setCredentials(cookies, { username, password }, secret);

		redirect(303, '/');
	}
};
