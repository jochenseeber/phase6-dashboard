import type { Cookies } from '@sveltejs/kit';
import type { Phase6Credentials } from './phase6/types';
import { encrypt, decrypt } from './crypto';

const COOKIE_NAME = 'phase6_session';
const MAX_AGE_SECONDS = 30 * 24 * 60 * 60; // 30 days

export async function getCredentials(
	cookies: Cookies,
	secret: string
): Promise<Phase6Credentials | null> {
	const encrypted = cookies.get(COOKIE_NAME);

	if (!encrypted) {
		return null;
	}

	try {
		const json = await decrypt(encrypted, secret);
		const parsed = JSON.parse(json) as { username: string; password: string };
		return { username: parsed.username, password: parsed.password };
	} catch {
		return null;
	}
}

export async function setCredentials(
	cookies: Cookies,
	credentials: Phase6Credentials,
	secret: string
): Promise<void> {
	const json = JSON.stringify({
		username: credentials.username,
		password: credentials.password
	});

	const encrypted = await encrypt(json, secret);

	cookies.set(COOKIE_NAME, encrypted, {
		path: '/',
		httpOnly: true,
		secure: true,
		sameSite: 'lax',
		maxAge: MAX_AGE_SECONDS
	});
}

export function refreshCredentials(cookies: Cookies): void {
	const encrypted = cookies.get(COOKIE_NAME);
	if (!encrypted) return;
	cookies.set(COOKIE_NAME, encrypted, {
		path: '/',
		httpOnly: true,
		secure: true,
		sameSite: 'lax',
		maxAge: MAX_AGE_SECONDS
	});
}

export function clearCredentials(cookies: Cookies): void {
	cookies.delete(COOKIE_NAME, { path: '/' });
}
