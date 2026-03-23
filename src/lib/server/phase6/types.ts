export interface Phase6Credentials {
	readonly username: string;
	readonly password: string;
}

export interface Phase6Session {
	readonly sessionId: string;
	readonly userId: string;
	readonly email: string;
}

export interface FamilyMember {
	readonly id: string;
	readonly name: string;
	readonly login: string;
	readonly roles: string[];
	readonly isAdmin: boolean;
}

export interface CardCounts {
	readonly SHOULD_PRACTICE_TODAY: number;
	readonly LEARNED_TODAY: number;
	readonly PRACTICE: number;
	readonly LIBRARY: number;
	readonly LAST_PHASE: number;
	readonly ACTIVE_NOT_LEARNED: number;
	readonly LEARN_NEW: number;
}

export interface Subject {
	readonly id: string;
	readonly ownerId: string;
	readonly name: string;
	readonly bookName: string;
	readonly disciplineId: string;
	readonly imageId: string;
	readonly lastPracticedDate: string;
	readonly cardCounts: CardCounts;
	readonly isExpired: boolean;
}

export interface DailyActivity {
	readonly date: string;
	readonly dueCards: number;
	readonly totalDueCards: number;
	readonly tthLimit: number;
}

export interface SubjectWithActivity extends Subject {
	readonly activity: DailyActivity[];
}

export interface ChildDashboard {
	readonly child: FamilyMember;
	readonly subjects: SubjectWithActivity[];
}
