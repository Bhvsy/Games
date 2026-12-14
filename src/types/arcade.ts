export type GameCategory = 'arcade' | 'psychological' | 'satisfying' | 'strategy';

export type FilterCategory =
  | 'all'
  | GameCategory
  | 'favorites'
  | 'recent';

export type SortOption = 'popular' | 'most-played' | 'highest-score' | 'shortest';

export type PlayerViewMode = 'standard' | 'theater' | 'fullscreen';

export type VirtualInputAction = 'up' | 'down' | 'left' | 'right' | 'action' | 'secondary';

export type GameStateStatus = 'ready' | 'playing' | 'paused' | 'gameover';

export interface GameHUD {
  score: number;
  label?: string;
  secondaryLabel?: string;
  secondaryValue?: string;
  lives?: number;
  maxLives?: number;
  extraText?: string;
}

export interface GameOverPayload {
  score: number;
  reason?: string;
  stats?: { label: string; value: string }[];
  reactionMs?: number;
  accuracyPct?: number;
  isWin?: boolean;
}

export interface GameCallbacks {
  onHudUpdate: (hud: GameHUD) => void;
  onGameOver: (payload: GameOverPayload) => void;
  onStatusChange?: (status: GameStateStatus) => void;
  onFpsSample?: (fps: number) => void;
  onToast?: (message: string) => void;
}

export interface GameInstance {
  mount: (container: HTMLElement, callbacks: GameCallbacks) => void;
  start: () => void;
  resize: (width: number, height: number) => void;
  pause: () => void;
  resume: () => void;
  restart: () => void;
  setPerformanceMode: (enabled: boolean) => void;
  handleVirtualInput: (action: VirtualInputAction, pressed: boolean) => void;
  destroy: () => void;
}

export interface GameMeta {
  id: string;
  popularityRank: number;
  title: string;
  subtitle: string;
  about: string;
  proTips: string[];
  category: GameCategory;
  categoryLabel: string;
  tags: string[];
  avgSessionMin: number;
  accentHex: string;
  secondaryHex: string;
  controls: { key: string; action: string }[];
  howToPlay: string[];
  virtualControls: 'dpad' | 'tap' | 'leftright' | 'none';
  actionLabel?: string;
  scoreUnit?: string;
}

export interface ArcadeSettings {
  muted: boolean;
  volume: number; // 0..1
  haptics: boolean;
  performanceMode: boolean;
  showFps: boolean;
  showVirtualControls: boolean;
}

export interface ArcadeSaveData {
  version: 1;
  xp: number;
  level: number;
  totalPlaytimeSec: number;
  dailyStreak: number;
  lastDailyDate: string;
  dailyCompletedDate: string;
  highScores: Record<string, number>;
  playCounts: Record<string, number>;
  favorites: string[];
  recentlyPlayed: string[];
  achievements: string[];
  fastestReactionMs: number | null;
  bestAccuracyPct: number | null;
  settings: ArcadeSettings;
  updatedAtMs: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  xpReward: number;
  category: 'milestone' | 'skill' | 'explorer' | 'daily';
  check: (data: ArcadeSaveData, context?: { lastGameId?: string; lastScore?: number; reactionMs?: number; accuracyPct?: number }) => boolean;
}

export interface DailyChallenge {
  dateKey: string;
  gameId: string;
  gameTitle: string;
  targetScore: number;
  description: string;
  xpReward: number;
}

export interface LeaderboardRecord {
  id: string;
  uid: string;
  displayName: string;
  gameId: string;
  score: number;
  level: number;
}
