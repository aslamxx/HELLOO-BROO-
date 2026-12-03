# HELLO EON — Obsidian Glass Spatial OS & PWA Upgrade Plan

HELLO EON will be elevated into a cohesive, installable multi-page spatial operating system uniting its 3D voice-reactive hologram with every previously hidden or unaligned capability—**Smart Room**, **Live Explore**, and **Adaptive Brain**—under one seamless **Obsidian Glass** aesthetic. Every page transition will flow smoothly via GPU-accelerated spring choreography, all verbose or bracketed copy will be distilled into concise micro-copy, and native-like mobile capabilities (PWA installation, offline resilience, Screen Wake Lock, Push Alerts, Web Bluetooth discovery, Smart Home webhook bridge, and an Embedded Skills portal) will bridge the web app cleanly to real hardware and cloud intelligence.

---

## User Review & Critical Decisions

Please review the confirmed scope and platform considerations before execution begins:

- **Full-Scope Upgrade Confirmed**: Visual redesign, seamless page-to-page animations, previously missing/unmounted pages (**Room**, **Explore**, **Brain**), and native-like PWA/device bridges are all included.
- **Unified Navigation Confirmed**: **Stage**, **Chat**, **Gmail**, **Planner**, **Room**, **Explore**, **Brain**, and **Sound** will live in a single unified navigation architecture, replacing the hidden floating sidebars and exposing the missing **Visual Modes** trigger on the 3D Stage.
- **Obsidian Glass Finish Confirmed**: Deep obsidian surfaces (`#060609`–`#0E0E18`) with crisp rose-violet specular rim reflections, multi-layered ambient depth shadows, custom geometric vector emblems, and high-contrast legibility—strictly keeping blur off the 3D WebGL stage overlays for smooth 60fps performance.
- **Native-Like Web Capabilities Confirmed**: Installable PWA with custom app icons & offline shell, Push Notification alerts for tasks/routines, Screen Wake Lock during active voice sessions, Web Bluetooth hardware discovery, real Smart Home HTTP/Home Assistant webhook bridge, and an Embedded Web Skills launcher.
- **Browser & Cloud Platform Notes**:
  - *Web Bluetooth* and *Push Notifications* require a secure HTTPS context and explicit one-tap user permission; unsupported browsers (such as iOS Safari for Web Bluetooth) will show a clear, concise status indicator and graceful fallback to the HTTP/Webhook Smart Bridge.
  - *Cloud Persistence*: If we persist Smart Room profiles, webhook endpoints, and Brain habits to Firebase Firestore alongside existing user data, Firestore security rules will be updated and deployed in lockstep with strict per-user ownership checks.

---

## 1. Overview & Core Concept

### Audit of What Was Missing or Disconnected
A full audit of HELLO EON uncovered five structural and visual gaps holding back the experience:

1. **Orphaned & Hidden Capabilities**:
   - **Adaptive Brain** (high-reasoning schedule, habit, and routine optimizer) is completely unmounted and unreachable in the interface.
   - **Smart Room** (infrared AC/projector, Wi-Fi lighting/plugs, routines) and **Live Explore** (live web search and Google Maps grounding) are absent from main navigation and rendered in an outdated cyan/slate sidebar theme that clashes with HELLO EON's rose-violet obsidian identity.
   - **Visual Modes** (Hologram / Cosmos / Aurora switcher) has no visible trigger in the bottom dock despite being wired underneath.
2. **Abrupt Page Switches**: Motion choreography is installed yet unused; views snap in and out without exit transitions, directional continuity, or an animated active-tab glide indicator.
3. **Verbose Copy & Mechanical Labels**: Long multi-sentence greetings, cluttered onboarding paragraphs, and bracketed engineering tags (`[ ACTIVE SHEET ]`, `[ SYSTEM CONFIG ]`, `[ EON POWERS ]`) break the calm, refined feel.
4. **Flat Surfaces & Inconsistent Vectors**: Panels lack top-edge specular reflections, layered elevation shadows, and unified vector emblems across views, and the app favicon still carries the legacy cyan hexagon palette.
5. **Missing Native-Like Bridge**: No PWA manifest, service worker, install prompt, offline awareness, Screen Wake Lock for hands-free voice sessions, reminder push alerts, real local device/webhook bridge, or quick-launch external skills drawer.

### Unified HELLO EON Experience
Every core capability is brought into one harmonious 8-view Spatial OS centered around the live 3D holographic companion:

- **Stage (3D Universe)**: Unobstructed interactive 3D avatar and Neural Cosmos with instant live voice, audio spectrum reactivity, quick node inspection, and a restored **Visual Modes** switcher.
- **Chat**: Streamlined conversational studio with crisp starter chips, voice playback, and instant handoff to tools.
- **Gmail**: Clean split-pane inbox, compose flow, and AI triage aligned with Obsidian Glass surfaces.
- **Planner**: Tabbed Sheets, Tasks, and Calendar workspace with tabular numerals, clean empty/loading states, and one-tap alert reminders.
- **Room (Smart Home & Hardware Bridge)**: Full-page Obsidian Glass control deck featuring device tiles, scenes, **Web Bluetooth** nearby device scanner, configurable **Smart Bridge** (Home Assistant / Webhook HTTP trigger), and an **Embedded Skills** portal for third-party web logins & services.
- **Explore (Live Web & Maps)**: Full-page Obsidian Glass grounded search & nearby places studio with clean citation cards and interactive map actions.
- **Brain (Adaptive Intelligence)**: Newly mounted full-page Obsidian Glass optimization studio powered by high-reasoning cloud analysis to synthesize routines, habits, and daily focus blocks.
- **Sound (Ambient Studio)**: Refined spatial audio & soundscape mixer synced with the 3D hologram atmosphere.

---

## 2. User Experience & Visual Design

### Obsidian Glass Visual System
- **Surface Hierarchy & Specular Reflections**:
  - *Base Void*: `#060609` deep obsidian canvas with subtle ambient rose-violet radial lighting gradients.
  - *Elevated Glass Cards*: Translucent obsidian layers (`#0D0D16`–`#131220`) topped with a razor-thin `1px` specular top-edge highlight gradient (`rgba(244, 114, 182, 0.34)` fading through `rgba(168, 85, 247, 0.22)` to transparent) that simulates overhead studio light catching dark glass.
  - *Layered Depth Shadows*: Dual-layer elevation shadows combining a tight dark contact shadow for crisp separation and a soft rose-violet ambient drop shadow on active/focused surfaces.
  - *Zero-Nesting Discipline*: Single elevation depth with crisp hairline dividers instead of stacked cards-inside-cards.
  - *WebGL Protection*: All overlays floating directly above the 3D Stage omit heavy `backdrop-blur` to preserve smooth 60fps rendering, relying on calibrated obsidian translucency and specular borders.
- **Typography & Strict Concise Micro-Copy**:
  - Retain `Plus Jakarta Sans` (display & UI) paired with `JetBrains Mono` (`tabular-nums`) for times, temperatures, counters, and metrics.
  - Eliminate all bracketed prefixes (`[ SYSTEM CONFIG ]`, `[ ACTIVE SHEET ]`, `[ NEW TASK ]`, `[ EON POWERS ]`, `[ Linked Nodes ]`).
  - Distill every welcome message, empty state, subtitle, and button label to 2–6 words of natural, direct copy (e.g., *"Ready to assist."*, *"No tasks yet"*, *"Scan Bluetooth"*, *"Optimize day"*).
  - Enforce zero-pill discipline: static metadata uses clean inline typography separated by middots (`·`), reserving rounded shapes strictly for interactive triggers and compact status badges where state is actionable.
- **Cohesive Custom Vector Emblems**:
  - Refresh the brand emblem and app icon to match the Obsidian Glass rose-violet aesthetic.
  - Introduce a unified set of minimal custom geometric SVG emblems for page headers (Stage Orb, Room Matrix, Explore Compass, Brain Lattice, Sound Wave) with subtle gradient strokes and fine specular accents.

### Navigation & Responsive Ergonomics
- **Desktop Top Bar**: Clean single-row navigation anchored by the HELLO EON mark on the left, a centered segmented bar for primary studios with a shared spring-animated rose-violet specular pill indicator (`layoutId`), and compact utility actions on the right (Install App CTA when available, Settings, Account). Every control uses `whitespace-nowrap shrink-0` so nothing wraps or collides.
- **Mobile Touch Ergonomics**:
  - Compact top app bar (`52px` height) with brand mark, active page title, and quick voice/account action.
  - Fixed ergonomic bottom thumb-zone tab bar (`56px` height, keeping combined sticky chrome under 15% of viewport height) featuring 5 core destinations (**Stage**, **Chat**, **Room**, **Planner**, **More** sheet unlocking **Gmail**, **Explore**, **Brain**, **Sound**, and **Skills**).
  - Minimum `44 × 44px` touch hitboxes across every interactive button, toggle, and list row.

### Seamless Page-to-Page Motion Choreography
- **Shared Navigation Glide**: Switching destinations smoothly slides a luminous specular highlight between tabs via spring physics.
- **Directional Spatial Transitions**: `AnimatePresence` orchestrates smooth `240ms–320ms` cross-depth transitions (`opacity` + subtle `y`/`scale` GPU-composited transforms only—never animating layout width/height/top/left).
- **Stage Persistence**: The 3D WebGL Hologram canvas remains mounted beneath the viewport and softly recedes (subtle scale/opacity dim) when entering full-page studios, eliminating WebGL reload flashes and making return transitions instantaneous.
- **Staggered Studio Reveals**: Cards and list groups cascade gently (`30ms` stagger) on mount, while honoring `prefers-reduced-motion` automatically.

---

## 3. Key Product Decisions & Trade-Offs

| Decision Area | Chosen Approach | Rationale & Trade-Off |
| :--- | :--- | :--- |
| **Native Capabilities on Web** | **Installable PWA + Standard Web Device APIs** (Service Worker, Wake Lock, Notifications, Web Bluetooth, HTTP Smart Bridge) | Delivers home-screen standalone launch, offline shell, screen-on voice sessions, alerts, and local hardware control directly from the browser without requiring App Store packaging. *Trade-off*: iOS Safari restricts background Bluetooth and requires Home Screen installation for Web Push; UI communicates capability availability cleanly. |
| **Room, Explore & Brain Layout** | **Full-Page Obsidian Glass Studios** in unified navigation | Eliminates cramped, mismatched cyan floating drawers and gives Smart Home controls, grounded Maps/Search results, and Brain insights breathing room on both desktop and mobile. *Trade-off*: Replaces side-by-side 3D peeking, offset by an instant 1-tap transition back to Stage. |
| **Smart Home Hardware Control** | **Dual-Path Control**: Live synced room state + Real HTTP Webhook / Home Assistant bridge + Web Bluetooth GATT discovery | Works immediately out-of-the-box for every user while allowing power users to point switches/scenes to real local or cloud endpoints and pair BLE peripherals. *Trade-off*: Direct local LAN webhooks require CORS/HTTPS proxy or tunnel when accessed over HTTPS; routed cleanly through the cloud backend proxy when configured. |
| **Embedded Web Skills** | **Curated Skills Portal Drawer / Modal** | Lets users open third-party skill portals, account links, and smart home dashboards cleanly within the app shell (using safe iframe embedding where permitted with graceful external fallback). *Trade-off*: Sites sending `X-Frame-Options: DENY` cannot render inside an iframe and automatically present a clean launch card. |
| **Animation Performance** | **Compositor-Only Motion + Persistent 3D Canvas** | Guarantees silky 60fps transitions without re-initializing Three.js shaders or dropping frames on mobile devices. |

---

## 4. Technical Architecture & Data Strategy

### High-Level System Architecture

```
┌────────────────────────────────────────────────────────────────────────────┐
│                        HELLO EON — PWA CLIENT SHELL                        │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │  Unified Navigation Shell (Top Bar + Mobile Bottom Bar + More Sheet) │  │
│  │  • Shared Spring Active Indicator  • Offline Banner  • Install CTA   │  │
│  └──────────────────────────────────┬───────────────────────────────────┘  │
│                                     ▼                                      │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │            GPU-Composited AnimatePresence Page Router                │  │
│  │  ┌────────┐ ┌──────┐ ┌───────┐ ┌─────────┐ ┌──────┐ ┌───────┐ ┌────┐ │  │
│  │  │ Stage  │ │ Chat │ │ Gmail │ │ Planner │ │ Room │ │Explore│ │Brain│ │  │
│  │  │ (3D)   │ │      │ │       │ │         │ │+BLE  │ │+Maps  │ │    │ │  │
│  │  └────────┘ └──────┘ └───────┘ └─────────┘ └──────┘ └───────┘ └────┘ │  │
│  └──────────────┬────────────────────────────────────────┬──────────────┘  │
│                 ▼                                        ▼                 │
│  ┌──────────────────────────────┐      ┌────────────────────────────────┐  │
│  │   Persistent 3D & Audio Core │      │   Native-Like Device Layer     │  │
│  │  • Three.js Hologram/Cosmos  │      │  • Service Worker & Manifest   │  │
│  │  • Visual Modes Switcher     │      │  • Screen Wake Lock (Voice)    │  │
│  │  • Live Voice & FFT Engine   │      │  • Web Notifications & Alerts  │  │
│  └──────────────┬───────────────┘      │  • Web Bluetooth Scanner       │  │
│                 │                      │  • Embedded Skills Launcher    │  │
└─────────────────┼──────────────────────┴────────────────┬───────────────┘  │
                  │ HTTPS / WebSocket                     │ Client OAuth     │
                  ▼                                       ▼                  │
┌────────────────────────────────────┐   ┌────────────────────────────────┐  │
│      Cloud Backend (Express)       │   │   Firebase & Google Workspace  │  │
│  • Gemini Live, Chat & High-Think  │   │  • Firebase Auth & Firestore   │  │
│  • Search & Maps Grounding Proxy   │   │  • Gmail, Calendar, Tasks,     │  │
│  • Real-Time Room State WebSocket  │   │    Sheets (Bearer Token APIs)  │  │
│  • Smart Home Webhook Relay Proxy  │   └────────────────────────────────┘  │
└────────────────────────────────────┘
```

### Interactive Component & Data Flows
1. **Navigation & Transition State**:
   - Single active-view state drives the persistent 3D Stage depth treatment, shared tab highlight, directional page transition, and URL hash/history awareness so browser Back navigation works naturally.
   - Selecting any 3D Cosmos orb node smoothly navigates to its corresponding studio (**Room**, **Explore**, **Brain**, **Planner**, **Gmail**, **Chat**, or **Sound**).
   - Bottom dock on the 3D Stage exposes a dedicated **Modes** trigger toggling the **Visual Modes** selector (*Hologram*, *Cosmos*, *Aurora*).
2. **PWA, Offline & Install Lifecycle**:
   - Web App Manifest configured with standalone display, `#060609` theme/background, `HELLO EON` short name, and full PNG icon suite (standard 192px/512px, padded maskable 512px, and 180px Apple touch icon).
   - Service Worker precaches static app shell assets and uses network-first caching for API data while gracefully displaying a sleek non-intrusive offline status strip when disconnected.
   - Smart install hook captures the browser install prompt for Android/Desktop and provides a concise 2-step Share → Add to Home Screen guide for iOS Safari.
3. **Native-Like Device Services**:
   - **Wake Lock Service**: Automatically acquires `navigator.wakeLock.request('screen')` while Live Voice is active and releases cleanly on pause, mute, or tab visibility change.
   - **Alerts & Push Service**: Requests Notification permission on demand from Planner/Room/Settings and fires rich local notifications for scheduled task reminders, calendar events, and triggered room routines (with quiet fallback toast in-app).
   - **Smart Bridge & Bluetooth Service**:
     - *Web Bluetooth*: Scans nearby BLE peripherals (`navigator.bluetooth.requestDevice`), shows connected device identity & signal/battery characteristics where exposed, and lets users bind quick actions.
     - *Smart Bridge*: Stores optional Home Assistant / Webhook URLs per device or scene and dispatches secure requests through a server-side relay route with SSRF/URL validation and immediate visual confirmation.
   - **Embedded Skills Portal**: Hosts configurable quick-access web portals (e.g., smart home dashboard, music service, shopping, custom skill URL) inside an Obsidian Glass modal viewer with safe sandbox attributes and direct external launch fallback.
4. **Data Persistence & Security**:
   - User profile, chat threads, presets, notes, and optional Smart Room bridge preferences/routines sync under user-scoped Firebase Firestore documents protected by strict owner-only security rules.
   - Server-side Smart Bridge relay validates target protocols (`https://` or explicit webhook rules), strips private headers, enforces short timeouts, and never exposes secrets to the browser.
