import { error, redirect, type Cookies } from '@sveltejs/kit';
import { Phase6Client, AuthenticationError } from '$lib/server/phase6/client';
import { getCredentials, clearCredentials } from '$lib/server/session';
import { getCookieSecret } from '$lib/server/env';
import type { PageServerLoad } from './$types';
import type { ChildDashboard, Phase6Credentials } from '$lib/server/phase6/types';

const MAX_AUTH_ATTEMPTS = 2;

async function authenticateWithRetry(
	credentials: Phase6Credentials,
	acceptLanguage: string | undefined,
	cookies: Cookies
): Promise<Phase6Client> {
	for (let attempt = 1; attempt <= MAX_AUTH_ATTEMPTS; attempt++) {
		try {
			const client = new Phase6Client(credentials, { acceptLanguage });
			await client.authenticate();
			return client;
		} catch (e) {
			if (e instanceof AuthenticationError && attempt < MAX_AUTH_ATTEMPTS) {
				continue;
			}

			if (e instanceof AuthenticationError) {
				clearCredentials(cookies);
				redirect(303, '/login');
			}

			error(502, 'Phase6 API ist vorübergehend nicht erreichbar');
		}
	}

	error(502, 'Phase6 API ist vorübergehend nicht erreichbar');
}

export const load: PageServerLoad = async ({ cookies, platform, request }) => {
	const secret = getCookieSecret(platform);
	const credentials = await getCredentials(cookies, secret);

	if (!credentials) {
		redirect(303, '/login');
	}

	const acceptLanguage = request.headers.get('accept-language') ?? 'de-DE';
	const client = await authenticateWithRetry(credentials, acceptLanguage, cookies);

	const members = await client.getFamilyMembers();
	const loadErrors: string[] = [];

	const allEntries = await Promise.all(
		members.map(async (member) => {
			const allSubjects = await client.getSubjects(member.id);
			const subjects = allSubjects.filter((s) => {
				const c = s.cardCounts;
				const totalCards = c.LIBRARY + c.PRACTICE + c.LAST_PHASE + c.ACTIVE_NOT_LEARNED + c.LEARN_NEW;
				if (s.ownerId === member.id && totalCards === 0) return false;
				return true;
			});
			const subjectsWithActivity = await Promise.all(
				subjects.map(async (subject) => {
					try {
						const activity = await client.getSubjectActivity(member.id, subject.id, subject.ownerId);
						return { ...subject, activity };
					} catch {
						loadErrors.push(subject.name);
						return { ...subject, activity: [] };
					}
				})
			);
			subjectsWithActivity.sort((a, b) => a.name.localeCompare(b.name, 'de'));
			return { child: member, subjects: subjectsWithActivity };
		})
	);

	const dashboard: ChildDashboard[] = allEntries.filter((entry) => entry.subjects.length > 0);

	const userId = client.getUserId();

	return { dashboard, userId, loadErrors };
};
