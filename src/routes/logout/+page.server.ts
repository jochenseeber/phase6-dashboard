import { redirect } from '@sveltejs/kit';
import { clearCredentials } from '$lib/server/session';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ cookies }) => {
		clearCredentials(cookies);
		redirect(303, '/login');
	}
};
