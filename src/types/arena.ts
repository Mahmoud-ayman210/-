export type QuestionCategory =
  | 'general'
  | 'football'
  | 'sports'
  | 'movies'
  | 'history'
  | 'science'
  | 'puzzles'
  | 'religion';

export type CompetitionCategory = QuestionCategory | 'mixed';

export type PageId =
  | 'home'
  | 'auth'
  | 'dashboard'
  | 'teams'
  | 'competitions'
  | 'live'
  | 'tournaments'
  | 'leaderboard'
  | 'profile'
  | 'history'
  | 'admin';

export interface UserPublic {
  uid: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  teamId: string;
  role: 'player' | 'admin';
  status: 'active' | 'banned';
  isGuest: boolean;
  gamesPlayed: number;
  wins: number;
  totalPoints: number;
  correctAnswers: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivate {
  email: string;
  phone: string;
  authProvider: 'google' | 'email' | 'phone' | 'guest';
  updatedAt?: unknown;
}

export interface Team {
  id: string;
  name: string;
  avatarUrl: string;
  inviteCode: string;
  captainId: string;
  memberIds: string[];
  memberCount: number;
  isComplete: boolean;
  wins: number;
  totalPoints: number;
  matchesPlayed: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TeamMember {
  uid: string;
  displayName: string;
  username: string;
  avatarUrl: string;
  role: 'captain' | 'member';
  isOnline: boolean;
  lastSeenAt?: unknown;
  joinedAt?: unknown;
}

export interface QuestionPublic {
  id: string;
  category: QuestionCategory;
  text: string;
  options: [string, string, string, string];
  imageUrl: string;
  timeLimit: number;
  points: number;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface QuestionSecret {
  questionId: string;
  correctIndex: number;
  explanation: string;
  updatedAt?: unknown;
}

export interface Competition {
  id: string;
  title: string;
  description: string;
  category: CompetitionCategory;
  status: 'upcoming' | 'live' | 'finished';
  scheduledAt: string;
  questionIds: string[];
  timePerQuestion: number;
  basePoints: number;
  speedBonusMax: number;
  prizeTitle: string;
  registeredTeamIds: string[];
  maxTeams: number;
  winnerTeamId: string;
  winnerTeamName: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TournamentGroupTeam {
  teamId: string;
  teamName: string;
  played: number;
  won: number;
  points: number;
}

export interface TournamentGroup {
  name: string;
  teams: TournamentGroupTeam[];
}

export interface TournamentMatch {
  id: string;
  stage: 'groups' | 'quarterfinal' | 'semifinal' | 'final';
  stageLabel: string;
  groupName?: string;
  teamAId: string;
  teamAName: string;
  teamBId: string;
  teamBName: string;
  scoreA: number;
  scoreB: number;
  winnerId: string;
  winnerName: string;
  scheduledAt: string;
  status: 'scheduled' | 'live' | 'completed';
}

export interface Tournament {
  id: string;
  title: string;
  description: string;
  category: CompetitionCategory;
  maxTeams: 4 | 8 | 16;
  status: 'registration' | 'groups' | 'knockout' | 'finished';
  registeredTeamIds: string[];
  groups: TournamentGroup[];
  matches: TournamentMatch[];
  prizeTitle: string;
  winnerTeamId: string;
  winnerTeamName: string;
  startsAt: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MatchStanding {
  rank: number;
  teamId: string;
  teamName: string;
  avatarUrl: string;
  score: number;
  correctCount: number;
  avgResponseMs: number;
}

export interface MatchResult {
  id: string;
  competitionId: string;
  competitionTitle: string;
  category: string;
  winnerTeamId: string;
  winnerTeamName: string;
  standings: MatchStanding[];
  recordedBy?: string;
  finishedAt?: unknown;
}

export interface Prize {
  id: string;
  title: string;
  description: string;
  tier: 'gold' | 'silver' | 'bronze' | 'special';
  pointsValue: number;
  recipientTeamName: string;
  competitionTitle: string;
  status: 'available' | 'awarded';
  createdAt?: unknown;
}

export interface AppNotification {
  id: string;
  userId: string;
  type:
    | 'competition_created'
    | 'team_invite_accepted'
    | 'tournament_schedule'
    | 'competition_started'
    | 'victory_qualified';
  title: string;
  message: string;
  linkTab: string;
  isRead: boolean;
  createdAt?: unknown;
}
