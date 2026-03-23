import { env } from '$env/dynamic/private';

let generatedSecret: string | null = null;

export function getCookieSecret(platform: App.Platform | undefined): string {
	const secret = (platform?.env.COOKIE_SECRET as string) ?? env.COOKIE_SECRET;

	if (secret) {
		return secret;
	}

	if (!generatedSecret) {
		const bytes = crypto.getRandomValues(new Uint8Array(32));
		generatedSecret = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
		console.warn(
			'COOKIE_SECRET not configured. Using auto-generated secret. Existing session cookies will be invalidated on restart.'
		);
	}

	return generatedSecret;
}
