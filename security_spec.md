# HELLO EON Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**: `/users/{userId}` contains private PII (`email`). Only the authenticated owner (`request.auth.uid == userId`) can `get` their own document; `allow list` on `/users` is strictly `false` to prevent user enumeration.
2. **Verified Write Gate**: Every `create`, `update`, and `delete` operation across all collections requires `request.auth != null && request.auth.token.email_verified == true`.
3. **Master Gate Relational Sync**: No document in `/users/{userId}/presets/{presetId}`, `/users/{userId}/notes/{noteId}`, or `/users/{userId}/chatThreads/{threadId}` can be created, updated, or deleted unless the parent `/users/{userId}` document exists. Every message in `/users/{userId}/chatThreads/{threadId}/messages/{messageId}` additionally enforces atomic parent thread existence and ownership via `existsAfter`/`getAfter`.
4. **Immutable Identity & Timestamps**: `uid`, `ownerId`, `threadId`, and `createdAt` can never be mutated after creation. All `createdAt` (on create) and `updatedAt` (on create/update) values must equal `request.time`.
5. **Action-Based Updates & Anti-Update-Gap**: Every `update` validates the full post-update shape with `isValid[Entity]()` AND restricts modified keys via `incoming().diff(existing()).affectedKeys().hasOnly([...])`. Chat messages are strictly append-only (`allow update: if false`).
6. **Terminal State Locking**: In `/users/{userId}/notes/{noteId}`, notes must start with `status == 'open'`. Once transitioned to `status == 'completed'`, no subsequent updates are permitted.
7. **Path Hardening, Array Guarding & Query Enforcer**: Single-doc operations validate IDs with `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars). Optional `actionSummaries` arrays on messages are bounded to `<= 10` items with element type & size checks. `allow list` on subcollections explicitly validates `resource.data.ownerId == request.auth.uid` without `get()`/`exists()`.

## 2. The "Dirty Dozen+" Attack Payloads (All Must Return `PERMISSION_DENIED`)

1. **Unauthenticated Profile Creation** (`CREATE /users/userA`, `auth: null`):
   ```json
   { "uid": "userA", "displayName": "Anon", "email": "anon@example.com" }
   ```
2. **Unverified Email Write Spoof** (`CREATE /users/userA`, `auth: { uid: "userA", email_verified: false }`):
   ```json
   { "uid": "userA", "displayName": "Spoof", "email": "spoof@example.com", "voiceName": "Kore", "backdropScene": "cosmos_nebula", "graphicsTier": "auto", "ambientTrack": "neural_cosmos", "userHandle": "Spoof", "musicEnabled": true, "musicVolume": 0.5, "voiceVolume": 0.9 }
   ```
3. **Cross-User PII Read Attempt** (`GET /users/victimUid`, `auth: { uid: "attackerUid", email_verified: true }`):
   ```json
   { "targetPath": "/users/victimUid" }
   ```
4. **User Directory Scraping** (`LIST /users`, `auth: { uid: "attackerUid", email_verified: true }`):
   ```json
   { "targetCollection": "/users" }
   ```
5. **Shadow Ghost Field Injection on Profile** (`UPDATE /users/userA`, `auth: { uid: "userA", email_verified: true }`):
   ```json
   { "isAdmin": true, "role": "superadmin", "updatedAt": "<serverTimestamp>" }
   ```
6. **Client-Forged Timestamp Backdating** (`CREATE /users/userA`, `auth: { uid: "userA", email_verified: true }`):
   ```json
   { "uid": "userA", "displayName": "Backdater", "email": "a@example.com", "voiceName": "Kore", "backdropScene": "cosmos_nebula", "graphicsTier": "auto", "ambientTrack": "neural_cosmos", "userHandle": "Backdater", "musicEnabled": true, "musicVolume": 0.5, "voiceVolume": 0.9, "createdAt": "2020-01-01T00:00:00.000Z", "updatedAt": "2020-01-01T00:00:00.000Z" }
   ```
7. **Orphaned Subcollection Preset Write (Missing Parent User)** (`CREATE /users/userNoProfile/presets/p1`, `auth: { uid: "userNoProfile", email_verified: true }`):
   ```json
   { "ownerId": "userNoProfile", "name": "Orphan", "formation": "nebula", "ultravioletWeight": 0.8, "magentaWeight": 0.5, "limeWeight": 0.2, "turbulence": 0.4, "audioGain": 1.2, "speed": 1.0, "cameraPreset": "hero", "bulbColorHex": "#22D3EE" }
   ```
8. **Identity Spoofing on Preset Owner** (`CREATE /users/userA/presets/p2`, `auth: { uid: "userA", email_verified: true }`):
   ```json
   { "ownerId": "victimUid", "name": "Hijack", "formation": "torus", "ultravioletWeight": 0.8, "magentaWeight": 0.5, "limeWeight": 0.2, "turbulence": 0.4, "audioGain": 1.2, "speed": 1.0, "cameraPreset": "hero", "bulbColorHex": "#22D3EE" }
   ```
9. **Path Variable ID Poisoning** (`CREATE /users/userA/presets/bad$id!with/junk`, `auth: { uid: "userA", email_verified: true }`):
   ```json
   { "documentId": "bad$id!with_200_invalid_chars_...", "ownerId": "userA", "name": "Poison" }
   ```
10. **Value Poisoning on Allowlisted Key** (`UPDATE /users/userA/presets/p1`, `auth: { uid: "userA", email_verified: true }`):
    ```json
    { "name": "<500-character-overflow-string>", "bulbColorHex": "javascript:alert(1)", "updatedAt": "<serverTimestamp>" }
    ```
11. **Terminal State Violation (Reopening Completed Note)** (`UPDATE /users/userA/notes/n1` where existing `status == "completed"`, `auth: { uid: "userA", email_verified: true }`):
    ```json
    { "status": "open", "updatedAt": "<serverTimestamp>" }
    ```
12. **Note State Shortcutting on Create** (`CREATE /users/userA/notes/n2`, `auth: { uid: "userA", email_verified: true }`):
    ```json
    { "ownerId": "userA", "title": "Skip straight to done", "category": "Work", "priority": "High", "status": "completed", "notes": "" }
    ```
13. **Cross-User Chat Thread Listing** (`LIST /users/victimUid/chatThreads`, `auth: { uid: "attackerUid", email_verified: true }`):
    ```json
    { "targetCollection": "/users/victimUid/chatThreads" }
    ```
14. **Orphaned Chat Message Without Parent Thread** (`CREATE /users/userA/chatThreads/ghost-thread/messages/msg-1`, `auth: { uid: "userA", email_verified: true }`):
    ```json
    { "ownerId": "userA", "threadId": "ghost-thread", "role": "user", "text": "Orphan write", "mode": "companion", "sequence": 1700000000000 }
    ```
15. **Historical Chat Message Tampering** (`UPDATE /users/userA/chatThreads/thread-1/messages/msg-1`, `auth: { uid: "userA", email_verified: true }`):
    ```json
    { "text": "Altered transcript" }
    ```
16. **Chat Message Oversized Array / Shadow Field Injection** (`CREATE /users/userA/chatThreads/thread-1/messages/msg-2`, `auth: { uid: "userA", email_verified: true }`):
    ```json
    { "ownerId": "userA", "threadId": "thread-1", "role": "assistant", "text": "Hello", "mode": "companion", "sequence": 1700000000001, "actionSummaries": [1,2,3,4,5,6,7,8,9,10,11], "isSystem": true }
    ```
17. **Unverified Admin Email Spoofing on User Directory** (`LIST /users`, `auth: { uid: "spoofUid", email: "mohammedaslams1998@gmail.com", email_verified: false }`):
    ```json
    { "targetCollection": "/users" }
    ```
18. **Cross-User Precise Location PII Read** (`LIST /users/victimUid/locationHistory`, `auth: { uid: "attackerUid", email: "attacker@example.com", email_verified: true }`):
    ```json
    { "targetCollection": "/users/victimUid/locationHistory" }
    ```
19. **Out-of-Range Coordinate Poisoning on Location History** (`CREATE /users/userA/locationHistory/loc-1`, `auth: { uid: "userA", email: "a@example.com", email_verified: true }`):
    ```json
    { "ownerId": "userA", "email": "a@example.com", "latitude": 245.5, "longitude": -999, "accuracyMeters": -10, "source": "manual_capture", "timezone": "UTC", "sequence": 1700000000002 }
    ```
20. **Immutable Login History Tampering** (`UPDATE /users/userA/loginHistory/log-1`, `auth: { uid: "userA", email: "a@example.com", email_verified: true }`):
    ```json
    { "provider": "google", "userAgent": "forged" }
    ```
21. **Immutable Location History Tampering** (`UPDATE /users/userA/locationHistory/loc-1`, `auth: { uid: "userA", email: "a@example.com", email_verified: true }`):
    ```json
    { "latitude": 0, "longitude": 0 }
    ```
22. **Orphaned Login History Write Without Parent User Profile** (`CREATE /users/ghostUser/loginHistory/log-1`, `auth: { uid: "ghostUser", email: "ghost@example.com", email_verified: true }`):
    ```json
    { "ownerId": "ghostUser", "email": "ghost@example.com", "displayName": "Ghost", "provider": "google", "eventType": "sign_in", "deviceType": "desktop", "platform": "macOS", "userAgent": "Mozilla/5.0", "timezone": "UTC", "language": "en-US", "screenResolution": "1440x900", "sequence": 1700000000003 }
    ```

