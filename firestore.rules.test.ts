/**
 * Phase 0 Security Test Suite for BHVSY ARCADE Firestore Rules.
 * Verifies all 12 Dirty Dozen adversarial payloads return PERMISSION_DENIED.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Profile Read',
    operation: 'get',
    path: '/users/alice',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-User Profile Read',
    operation: 'get',
    path: '/users/bob',
    auth: { uid: 'alice', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified Email Write',
    operation: 'create',
    path: '/users/alice',
    auth: { uid: 'alice', email_verified: false },
    payload: { uid: 'alice', displayName: 'Alice' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Identity Spoofing on Create',
    operation: 'create',
    path: '/users/alice',
    auth: { uid: 'alice', email_verified: true },
    payload: { uid: 'bob', displayName: 'Spoofer' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow Field Injection',
    operation: 'create',
    path: '/users/alice',
    auth: { uid: 'alice', email_verified: true },
    payload: { uid: 'alice', displayName: 'Alice', isAdmin: true, role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Client-Spoofed Timestamp',
    operation: 'create',
    path: '/users/alice',
    auth: { uid: 'alice', email_verified: true },
    payload: { uid: 'alice', displayName: 'Alice', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Immutable Field Tampering',
    operation: 'update',
    path: '/users/alice',
    auth: { uid: 'alice', email_verified: true },
    payload: { uid: 'bob' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Array Resource Exhaustion',
    operation: 'update',
    path: '/users/alice',
    auth: { uid: 'alice', email_verified: true },
    payload: { favorites: Array.from({ length: 25 }, (_, i) => `game-${i}`) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Value Poisoning on Update',
    operation: 'update',
    path: '/users/alice',
    auth: { uid: 'alice', email_verified: true },
    payload: { xp: '999999', displayName: 'A'.repeat(200) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Leaderboard Key Hijacking',
    operation: 'create',
    path: '/leaderboards/neon-metro-dash_bob',
    auth: { uid: 'alice', email_verified: true },
    payload: { uid: 'alice', gameId: 'neon-metro-dash', displayName: 'Alice', score: 99999, level: 5 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Leaderboard Negative Score Poisoning',
    operation: 'create',
    path: '/leaderboards/neon-metro-dash_alice',
    auth: { uid: 'alice', email_verified: true },
    payload: { uid: 'alice', gameId: 'neon-metro-dash', displayName: 'Alice', score: -500, level: 1 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unbounded Users Collection Scraping',
    operation: 'list',
    path: '/users',
    auth: { uid: 'alice', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];
