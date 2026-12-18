import { CompetitionCategory, QuestionCategory } from '../types/arena';

export const ASSETS = {
  heroArena: '/src/assets/images/arena_hero_banner_1797557583142.jpg',
  trophy: '/src/assets/images/trophy_championship_1797557583056.jpg',
  falconAvatar: '/src/assets/images/avatar_cyber_falcon_1797557583153.jpg',
  lionAvatar: '/src/assets/images/avatar_golden_lion_1797557583617.jpg',
  phoenixAvatar: '/src/assets/images/avatar_purple_phoenix_1797557584394.jpg',
} as const;

export const TEAM_EMBLEMS = [
  { id: 'falcon', label: 'شعار الصقر الأزرق', url: ASSETS.falconAvatar },
  { id: 'lion', label: 'شعار الأسد الذهبي', url: ASSETS.lionAvatar },
  { id: 'phoenix', label: 'شعار العنقاء البنفسجي', url: ASSETS.phoenixAvatar },
  { id: 'trophy', label: 'شعار تاج البطولة', url: ASSETS.trophy },
] as const;

export const PLAYER_AVATARS = [
  { id: 'falcon', label: 'الصقر', url: ASSETS.falconAvatar },
  { id: 'lion', label: 'الأسد', url: ASSETS.lionAvatar },
  { id: 'phoenix', label: 'العنقاء', url: ASSETS.phoenixAvatar },
] as const;

export const CATEGORY_LABELS: Record<CompetitionCategory, string> = {
  general: 'معلومات عامة',
  football: 'كرة القدم',
  sports: 'الرياضة',
  movies: 'الأفلام والمسلسلات',
  history: 'التاريخ والجغرافيا',
  science: 'العلوم والتكنولوجيا',
  puzzles: 'الألغاز والذكاء',
  religion: 'الثقافة الدينية',
  mixed: 'مسابقة شاملة',
};

export const QUESTION_CATEGORIES: { id: QuestionCategory; label: string }[] = [
  { id: 'general', label: 'معلومات عامة' },
  { id: 'football', label: 'كرة القدم' },
  { id: 'sports', label: 'الرياضة' },
  { id: 'movies', label: 'الأفلام والمسلسلات' },
  { id: 'history', label: 'التاريخ والجغرافيا' },
  { id: 'science', label: 'العلوم والتكنولوجيا' },
  { id: 'puzzles', label: 'الألغاز والذكاء' },
  { id: 'religion', label: 'الثقافة الدينية' },
];

export const COMPETITION_STATUS_LABELS: Record<'upcoming' | 'live' | 'finished', string> = {
  upcoming: 'قادمة',
  live: 'مباشرة الآن',
  finished: 'منتهية',
};

export const TOURNAMENT_STATUS_LABELS: Record<'registration' | 'groups' | 'knockout' | 'finished', string> = {
  registration: 'باب التسجيل مفتوح',
  groups: 'مرحلة المجموعات',
  knockout: 'خروج المغلوب',
  finished: 'انتهت البطولة',
};

export const NOTIFICATION_TYPE_LABELS: Record<string, string> = {
  competition_created: 'مسابقة جديدة',
  team_invite_accepted: 'انضمام للفريق',
  tournament_schedule: 'موعد بطولة',
  competition_started: 'انطلاق مسابقة',
  victory_qualified: 'فوز وتأهل',
};

export function formatArabicDateTime(value: unknown): string {
  if (!value) return 'غير محدد';
  let date: Date | null = null;
  if (typeof value === 'string') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  } else if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    date = (value as { toDate: () => Date }).toDate();
  } else if (value instanceof Date) {
    date = value;
  }

  if (!date) return String(value);

  return new Intl.DateTimeFormat('ar-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
