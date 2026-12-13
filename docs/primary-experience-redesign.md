# Primary experience redesign

Implemented December 13, 2026 on `main`.

## Preservation

- Original `master`: `64f243f79da055990e1bf494ce1b18edbecf0aa2`, unchanged.
- Full laboratory checkpoint: `e8713ff`.
- Shared execution/Lab extraction: `a3ebec1`.
- Primary presentation and event integration: `893a48c`.
- Original historical HTML and server were inspected in full before extraction.
- Backend, event protocol, persistence, inference, security and Railway configuration were not changed by the redesign.

## Implemented

- Default `/`: dark two-column source editor and dynamic specialist pipeline.
- `/lab`: preserved graph, inspector, artifacts, semantic comparison, revision/evaluation inspection, replay controls and panel resizing, with a return link.
- One context-provided execution session: one admission and SSE transport, one authoritative reducer state, shared revision selection and replay controller.
- History navigation preserves active work, event output, manual expansion and replay position.
- Streaming JSON fields are decoded as escaped text previews. Validated artifacts alone change source.
- Line diff attribution handles insertions and deletions without falsely marking unchanged shifted lines.
- Original/Latest/history selection, capability-colored source regions, revision-producing task controls, fixed-case results and explicit fixture/unavailable states.
- Independent specialists grouped by dependency stage; real retries and revisions retain task instances.
- Bounded output, manual expansion, scroll-follow suspension, reduced-motion support and keyboard splitters.
- Self-hosted Space Grotesk wordmark and JetBrains Mono source font.
- Removed promotional headings and filler copy from both interfaces following the user's correction.

## Validation

Final validation: 44 backend tests, 13 frontend unit tests, and 21 Playwright browser tests passed (78 total). Svelte/TypeScript reported zero errors and zero warnings. The native clean build (`python scripts/build.py`) passed, and npm reported zero dependency vulnerabilities. Browser tests ran against the unified FastAPI server at `http://127.0.0.1:8765`. The Monaco chunk retains Vite's large-chunk advisory; it is lazily loaded. Tests cover the original laboratory, shared navigation, one transport/admission, replay continuity, source attribution, early cancellation, safe partial output, verification failures, browser history and four desktop sizes. Screenshots are under `docs/screenshots/`.

## Remaining limitations

Only the curated Python experiment is supported. Its source is read-only because custom source execution is not authorized by the existing backend contract. The editor is prepared for an explicit future editable mode. No API key or real model call was used. The available recording is an engine fixture, and its evaluation receipts are test doubles. Local runs still report evaluation unavailable until an isolated Python runtime is implemented.

No deployment or DNS modification is part of this change. The user confirmed that Railway is not connected to the repository, permitting the requested push of `main` without triggering Railway.
