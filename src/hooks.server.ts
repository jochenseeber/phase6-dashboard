import { redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit';
import { refreshCredentials } from '$lib/server/session';

export const handle: Handle = async ({ event, resolve }) => {
	const proto = event.request.headers.get('x-forwarded-proto');
	if (proto === 'http') {
		const httpsUrl = event.url.href.replace(/^http:/, 'https:');
		redirect(301, httpsUrl);
	}

	refreshCredentials(event.cookies);

	const response = await resolve(event);
	response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('X-Frame-Options', 'DENY');
	return response;
};
