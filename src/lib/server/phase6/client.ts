import type {
	Phase6Credentials,
	Phase6Session,
	FamilyMember,
	Subject,
	CardCounts,
	DailyActivity
} from './types';

const CLASSIC_BASE_URL = 'https://www.phase-6.de';
const API_BASE_URL = 'https://lernen.phase-6.de/server.integration';
const REQUEST_TIMEOUT_MS = 10_000;

export class AuthenticationError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'AuthenticationError';
	}
}

export class Phase6Client {
	private session: Phase6Session | null = null;
	private readonly clientId: string;
	private readonly acceptLanguage: string | undefined;

	constructor(
		private readonly credentials: Phase6Credentials,
		options?: { acceptLanguage?: string }
	) {
		this.clientId = crypto.randomUUID();
		this.acceptLanguage = options?.acceptLanguage;
	}

	async authenticate(): Promise<Phase6Session> {
		const sessionId = await this.obtainSessionId();
		const userInfo = await this.fetchUserInfo(sessionId);

		this.session = {
			sessionId,
			userId: userInfo.userDnsId,
			email: userInfo.email
		};

		return this.session;
	}

	getUserId(): string {
		return this.requireSession().userId;
	}

	async getFamilyMembers(): Promise<FamilyMember[]> {
		const session = this.requireSession();
		const data = await this.apiGet<UserGroupsContent>(`/${session.userId}/usergroups`);
		const members = data.members;

		return members.map((member) => ({
			id: member.id,
			name: member.name,
			login: member.login,
			roles: member.roles,
			isAdmin: member.isAdmin
		}));
	}

	async getSubjects(childId: string): Promise<Subject[]> {
		const data = await this.apiGet<UserSubjectsContent>(
			`/userSubjectsFromGroupData/${childId}/true/foreign`
		);

		return data.subjects.map((entry) => {
			const subjectId = entry[0] as SubjectId;
			const subjectData = entry[1] as SubjectData;

			const cardCountsRaw = subjectData.groupedCardCount.cardCounts;
			const cardCounts = extractCardCounts(cardCountsRaw);

			return {
				id: subjectId.id,
				ownerId: subjectId.ownerId,
				name: subjectData.subjectContent.name,
				bookName: subjectData.subjectContent.bookName,
				disciplineId: subjectData.subjectContent.disciplineId,
				imageId: subjectData.subjectContent.imageId,
				lastPracticedDate: subjectData.subjectMetadata.lastPracticedDate,
				cardCounts,
				isExpired: subjectData.isExpired
			};
		});
	}

	async getSubjectActivity(childId: string, subjectId: string, ownerId: string): Promise<DailyActivity[]> {
		const data = await this.apiPost<ActivityContent>('/report/activity', {
			userId: childId,
			subjectId: { id: subjectId, ownerId }
		});

		return data.dayActivityList.map((entry) => ({
			date: entry.date,
			dueCards: entry.dueCards,
			totalDueCards: entry.totalDueCards,
			tthLimit: entry.tthLimit
		}));
	}

	private async obtainSessionId(): Promise<string> {
		const loginUrl = `${CLASSIC_BASE_URL}/session/login-web`;
		const backTo = `${CLASSIC_BASE_URL}/classic/service/user/index_secured.html`;
		const formData = new URLSearchParams({
			josso_cmd: 'login',
			josso_username: this.credentials.username,
			josso_password: this.credentials.password,
			josso_back_to: backTo,
			josso_on_error: `${CLASSIC_BASE_URL}/classic/service/user/login.html?ErrorCode=user.login.wrong&josso_back_to=${encodeURIComponent(backTo)}`
		});

		const response = await fetch(loginUrl, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/x-www-form-urlencoded',
				'User-Agent': 'Mozilla/5.0 (compatible; Phase6Dashboard/1.0)'
			},
			body: formData.toString(),
			redirect: 'manual',
			signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
		});

		const cookies = response.headers.getSetCookie();

		const sessionCookie = cookies
			.map((cookie) => cookie.split(';')[0])
			.find((cookie) => cookie.startsWith('JOSSO_SESSIONID='));

		if (!sessionCookie) {
			throw new AuthenticationError('Failed to obtain JOSSO session ID from login response');
		}

		return sessionCookie.split('=')[1];
	}

	private async fetchUserInfo(sessionId: string): Promise<JossoInfoContent> {
		const response = await fetch(`${API_BASE_URL}/jossoInfo`, {
			headers: this.buildHeaders(sessionId, this.credentials.username),
			signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
		});

		if (!response.ok) {
			throw new Error(`Failed to fetch user info: ${response.status} ${response.statusText}`);
		}

		const data = (await response.json()) as ApiResponse<JossoInfoContent>;

		if (data.httpCode !== 200) {
			throw new Error(`API error fetching user info: ${data.httpCode}`);
		}

		return data.replyContent;
	}

	private async apiGet<T>(path: string): Promise<T> {
		const session = this.requireSession();
		const response = await fetch(`${API_BASE_URL}${path}`, {
			headers: this.buildHeaders(session.sessionId, session.email),
			signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
		});

		if (!response.ok) {
			throw new Error(`API request failed: ${response.status} ${response.statusText} for ${path}`);
		}

		const data = (await response.json()) as ApiResponse<T>;

		if (data.httpCode !== 200) {
			throw new Error(`API error for ${path}: ${data.httpCode}`);
		}

		return data.replyContent;
	}

	private async apiPost<T>(path: string, body: unknown): Promise<T> {
		const session = this.requireSession();
		const headers = this.buildHeaders(session.sessionId, session.email);
		headers['Content-Type'] = 'application/json';

		const response = await fetch(`${API_BASE_URL}${path}`, {
			method: 'POST',
			headers,
			body: JSON.stringify(body),
			signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
		});

		if (!response.ok) {
			throw new Error(`API request failed: ${response.status} ${response.statusText} for ${path}`);
		}

		const data = (await response.json()) as ApiResponse<T>;

		if (data.httpCode !== 200) {
			throw new Error(`API error for ${path}: ${data.httpCode}`);
		}

		return data.replyContent;
	}

	private buildHeaders(sessionId: string, email: string): Record<string, string> {
		const headers: Record<string, string> = {
			Accept: 'application/json',
			'User-Agent': 'Mozilla/5.0 (compatible; Phase6Dashboard/1.0)',
			'X-JAUTHTOKEN': sessionId,
			'X-CLIENTID': this.clientId,
			'X-LBTOKEN': email
		};

		if (this.acceptLanguage) {
			headers['Accept-Language'] = this.acceptLanguage;
		}

		return headers;
	}

	private requireSession(): Phase6Session {
		if (!this.session) {
			throw new Error('Not authenticated. Call authenticate() first.');
		}
		return this.session;
	}
}

function extractCardCounts(raw: Record<string, { cardCount: number }>): CardCounts {
	return {
		SHOULD_PRACTICE_TODAY: raw['SHOULD_PRACTICE_TODAY']?.cardCount ?? 0,
		LEARNED_TODAY: raw['LEARNED_TODAY']?.cardCount ?? 0,
		PRACTICE: raw['PRACTICE']?.cardCount ?? 0,
		LIBRARY: raw['LIBRARY']?.cardCount ?? 0,
		LAST_PHASE: raw['LAST_PHASE']?.cardCount ?? 0,
		ACTIVE_NOT_LEARNED: raw['ACTIVE_NOT_LEARNED']?.cardCount ?? 0,
		LEARN_NEW: raw['LEARN_NEW']?.cardCount ?? 0
	};
}

// Internal API response types

interface ApiResponse<T> {
	httpCode: number;
	replyContent: T;
}

interface JossoInfoContent {
	userDnsId: string;
	email: string;
	displayName: string;
	firstName: string;
	lastName: string;
	roles: string[];
}

interface UserGroupsContent {
	groups: { id: string; name: string; type: string }[];
	members: {
		id: string;
		name: string;
		login: string;
		roles: string[];
		isAdmin: boolean;
	}[];
}

interface SubjectId {
	id: string;
	ownerId: string;
}

interface SubjectData {
	subjectContent: {
		name: string;
		bookName: string;
		disciplineId: string;
		imageId: string;
	};
	subjectMetadata: {
		lastPracticedDate: string;
	};
	groupedCardCount: {
		cardCounts: Record<string, { cardCount: number }>;
	};
	isExpired: boolean;
}

interface ActivityContent {
	dayActivityList: {
		date: string;
		dueCards: number;
		totalDueCards: number;
		tthLimit: number;
	}[];
}

interface UserSubjectsContent {
	subjects: [SubjectId, SubjectData][];
}
