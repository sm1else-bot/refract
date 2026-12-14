# UI copy and interaction cleanup

Scope: the standalone REFRACT application, including the primary pipeline and Execution Lab. The portfolio and project collection are unchanged.

The product flow is program selection, Run, then code and test inspection. One primary Run action appears in each view. Playback remains available through restart, pause/resume, step, speed and timeline controls. Ready, Running, Paused, Complete and Failed describe execution state. Before and After replace the old source comparison labels.

Program, revision and speed controls share a styled listbox with keyboard navigation, type-ahead, Escape/outside dismissal and viewport-aware positioning. A static language label replaces the single-option language dropdown. Program changes pause playback; a selection version prevents a slower response from replacing a newer choice.

Repeated metadata, execution buttons, model badges, preservation captions, implementation notes and the informational settings modal have been removed. Layout reset remains an icon control. Agent outputs, plans, source revisions, line attribution, generated tests, checks and graph connections remain inspectable. Execution data is unchanged; human-facing labels are mapped without rewriting source artifacts.

The Lab uses each program's language and filename for inspection and downloads. Its Tests view includes predefined and generated cases. Both views start Ready on direct load and retain the session when navigating between them. Architecture and recording details remain in the repository documentation.

## Verification

Run `npm run test:ui` against the Pages preview at `http://127.0.0.1:8766/refract/`, or override `PAGES_URL`. The audit inspects stage boundaries across all ten programs in both views, checks source and test artifacts, exercises controls and dropdowns, and saves screenshots and `docs/ui-cleanup-verification.json`. The Playwright suite covers source comparison, the inspector, direct Lab refresh and load-error recovery. Unit checks cover state reconstruction, streaming and line attribution.
