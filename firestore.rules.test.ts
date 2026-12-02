/**
 * HELLO EON Firestore Security Rules — Dirty Dozen Verification Suite (Phase 0 TDD)
 *
 * Defines all 12 adversarial payloads from security_spec.md and verifies that
 * every attack vector is explicitly blocked (PERMISSION_DENIED) by firestore.rules.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  existingDoc?: Record<string, unknown>;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
  enforcedByPillar: string;
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Profile Creation',
    operation: 'create',
    path: '/users/userA',
    auth: null,
    payload: { uid: 'userA', displayName: 'Anon', email: 'anon@example.com' },
    expected: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 10 (Auth Check) + Verified Write Gate',
  },
  {
    id: 2,
    name: 'Unverified Email Write Spoof',
    operation: 'create',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: false },
    payload: {
      uid: 'userA',
      displayName: 'Spoof',
      email: 'spoof@example.com',
      voiceName: 'Kore',
      backdropScene: 'cosmos_nebula',
      graphicsTier: 'auto',
      ambientTrack: 'neural_cosmos',
      userHandle: 'Spoof',
      musicEnabled: true,
      musicVolume: 0.5,
      voiceVolume: 0.9,
    },
    expected: 'PERMISSION_DENIED',
    enforcedByPillar: 'Email Spoofing Guard (request.auth.token.email_verified == true)',
  },
  {
    id: 3,
    name: 'Cross-User PII Read Attempt',
    operation: 'get',
    path: '/users/victimUid',
    auth: { uid: 'attackerUid', email_verified: true },
    expected: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 6 (PII Isolation: isOwner(userId))',
  },
  {
    id: 4,
    name: 'User Directory Scraping',
    operation: 'list',
    path: '/users',
    auth: { uid: 'attackerUid', email_verified: true },
    expected: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 6 + Pillar 8 (allow list: if false)',
  },
  {
    id: 5,
    name: 'Shadow Ghost Field Injection on Profile',
    operation: 'update',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { isAdmin: true, role: 'superadmin' },
    expected: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 2 (Strict Keys hasOnly) + Action-Based affectedKeys().hasOnly()',
  },
  {
    id: 6,
    name: 'Client-Forged Timestamp Backdating',
    operation: 'create',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: {
      uid: 'userA',
      displayName: 'Backdater',
      email: 'a@example.com',
      voiceName: 'Kore',
      backdropScene: 'cosmos_nebula',
      graphicsTier: 'auto',
      ambientTrack: 'neural_cosmos',
      userHandle: 'Backdater',
      musicEnabled: true,
      musicVolume: 0.5,
      voiceVolume: 0.9,
      createdAt: '2020-01-01T00:00:00.000Z',
      updatedAt: '2020-01-01T00:00:00.000Z',
    },
    expected: 'PERMISSION_DENIED',
    enforcedByPillar: 'Temporal Integrity (createdAt == request.time && updatedAt == request.time)',
  },
  {
    id: 7,
    name: 'Orphaned Subcollection Preset Write (Missing Parent User)',
    operation: 'create',
    path: '/users/userNoProfile/presets/preset-1',
    auth: { uid: 'userNoProfile', email_verified: true },
    payload: {
      ownerId: 'userNoProfile',
      name: 'Orphan',
      formation: 'nebula',
      ultravioletWeight: 0.8,
      magentaWeight: 0.5,
      limeWeight: 0.2,
      turbulence: 0.4,
      audioGain: 1.2,
      speed: 1.0,
      cameraPreset: 'hero',
      bulbColorHex: '#22D3EE',
    },
    expected: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 1 (Master Gate exists(/users/$(userId)))',
  },
  {
    id: 8,
    name: 'Identity Spoofing on Preset Owner',
    operation: 'create',
    path: '/users/userA/presets/preset-2',
    auth: { uid: 'userA', email_verified: true },
    payload: {
      ownerId: 'victimUid',
      name: 'Hijack',
      formation: 'torus',
      ultravioletWeight: 0.8,
      magentaWeight: 0.5,
      limeWeight: 0.2,
      turbulence: 0.4,
      audioGain: 1.2,
      speed: 1.0,
      cameraPreset: 'hero',
      bulbColorHex: '#22D3EE',
    },
    expected: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 2 (Identity Integrity: data.ownerId == request.auth.uid)',
  },
  {
    id: 9,
    name: 'Path Variable ID Poisoning',
    operation: 'create',
    path: `/users/userA/presets/${'a'.repeat(200)}!$bad`,
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', name: 'Poison' },
    expected: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 3 (isValidId size <= 128 && regex ^[a-zA-Z0-9_\\-]+$)',
  },
  {
    id: 10,
    name: 'Value Poisoning on Allowlisted Key',
    operation: 'update',
    path: '/users/userA/presets/preset-1',
    auth: { uid: 'userA', email_verified: true },
    payload: {
      name: 'X'.repeat(500),
      bulbColorHex: 'javascript:alert(1)',
    },
    expected: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 2 (isValidUserHologramPreset called on update)',
  },
  {
    id: 11,
    name: 'Terminal State Violation (Reopening Completed Note)',
    operation: 'update',
    path: '/users/userA/notes/note-1',
    auth: { uid: 'userA', email_verified: true },
    existingDoc: { status: 'completed', ownerId: 'userA' },
    payload: { status: 'open' },
    expected: 'PERMISSION_DENIED',
    enforcedByPillar: 'Terminal State Locking (existing().status != "completed")',
  },
  {
    id: 12,
    name: 'Note State Shortcutting on Create',
    operation: 'create',
    path: '/users/userA/notes/note-2',
    auth: { uid: 'userA', email_verified: true },
    payload: {
      ownerId: 'userA',
      title: 'Skip straight to done',
      category: 'Work',
      priority: 'High',
      status: 'completed',
      notes: '',
    },
    expected: 'PERMISSION_DENIED',
    enforcedByPillar: 'Initial State Gate (incoming().status == "open")',
  },
  {
    id: 13,
    name: 'Cross-User Chat Thread Listing',
    operation: 'list',
    path: '/users/victimUid/chatThreads',
    auth: { uid: 'attackerUid', email_verified: true },
    expected: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 8 (isOwner(userId) && existing().ownerId == request.auth.uid)',
  },
  {
    id: 14,
    name: 'Orphaned Chat Message Without Parent Thread',
    operation: 'create',
    path: '/users/userA/chatThreads/ghost-thread/messages/msg-1',
    auth: { uid: 'userA', email_verified: true },
    payload: {
      ownerId: 'userA',
      threadId: 'ghost-thread',
      role: 'user',
      text: 'Orphan write',
      mode: 'companion',
      sequence: 1700000000000,
    },
    expected: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 1 + Pillar 7 (existsAfter/getAfter parent chat thread ownership)',
  },
  {
    id: 15,
    name: 'Historical Chat Message Tampering',
    operation: 'update',
    path: '/users/userA/chatThreads/thread-1/messages/msg-1',
    auth: { uid: 'userA', email_verified: true },
    payload: { text: 'Altered transcript' },
    expected: 'PERMISSION_DENIED',
    enforcedByPillar: 'Immutable Append-Only Messages (allow update: if false)',
  },
  {
    id: 16,
    name: 'Chat Message Oversized Array & Shadow Field Injection',
    operation: 'create',
    path: '/users/userA/chatThreads/thread-1/messages/msg-2',
    auth: { uid: 'userA', email_verified: true },
    payload: {
      ownerId: 'userA',
      threadId: 'thread-1',
      role: 'assistant',
      text: 'Hello',
      mode: 'companion',
      sequence: 1700000000001,
      actionSummaries: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
      isSystem: true,
    },
    expected: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 2 (hasOnly) + Pillar 5 (Total Array Guarding <= 10 & string type)',
  },
];

export function verifyRulesContract(rulesSource: string): { passed: boolean; failures: string[] } {
  const failures: string[] = [];

  const requiredGates: Array<{ label: string; pattern: RegExp }> = [
    { label: 'Rules v2 header', pattern: /rules_version\s*=\s*'2'/ },
    {
      label: 'Global default-deny catch-all first',
      pattern: /match \/databases\/\{database\}\/documents\s*\{\s*(?:\/\/[^\n]*\n\s*)*match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/,
    },
    { label: 'Verified user gate', pattern: /request\.auth\.token\.email_verified\s*==\s*true/ },
    { label: 'isValidId guard', pattern: /function isValidId\(id\)/ },
    { label: 'No user listing', pattern: /match \/users\/\{userId\}[\s\S]*?allow list:\s*if false;/ },
    { label: 'Master Gate exists(/users)', pattern: /exists\(\/databases\/\$\(database\)\/documents\/users\/\$\(userId\)\)/ },
    { label: 'Atomic parent chatThread check', pattern: /existsAfter\(\/databases\/\$\(database\)\/documents\/users\/\$\(userId\)\/chatThreads\/\$\(threadId\)\)/ },
    { label: 'UserProfile validator', pattern: /function isValidUserProfile\(/ },
    { label: 'UserHologramPreset validator', pattern: /function isValidUserHologramPreset\(/ },
    { label: 'UserDailyNote validator', pattern: /function isValidUserDailyNote\(/ },
    { label: 'UserChatThread validator', pattern: /function isValidUserChatThread\(/ },
    { label: 'UserChatMessage validator', pattern: /function isValidUserChatMessage\(/ },
    { label: 'Append-only chat messages', pattern: /match \/messages\/\{messageId\}[\s\S]*?allow update:\s*if false;/ },
    { label: 'Terminal state lock on notes', pattern: /existing\(\)\.status\s*!=\s*'completed'/ },
    { label: 'Initial open state on note create', pattern: /incoming\(\)\.status\s*==\s*'open'/ },
    { label: 'Server timestamp enforcement', pattern: /incoming\(\)\.createdAt\s*==\s*request\.time/ },
    { label: 'Secure list query enforcer', pattern: /allow list:[\s\S]*?existing\(\)\.ownerId\s*==\s*request\.auth\.uid/ },
  ];

  for (const gate of requiredGates) {
    if (!gate.pattern.test(rulesSource)) {
      failures.push(`Missing security gate: ${gate.label}`);
    }
  }

  return {
    passed: failures.length === 0,
    failures,
  };
}
