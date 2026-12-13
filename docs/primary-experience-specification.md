# REFRACT 2.0 — Primary Experience Redesign

## 1. Objective and correction of direction

The current REFRACT 2.0 implementation has a substantially more sophisticated architecture than the original REFRACT. However, the primary user interface has diverged too far from what made the original application compelling.

The current interface exposes too much of the underlying orchestration machinery to the user. The permanent graph canvas, dedicated inspector, multiple source tabs, artifact inspection controls and execution metadata make the application feel like a complex workflow engineering workstation rather than a compelling demonstration of multi-agent code intelligence.

We are correcting this direction.

**The goal is to recreate the original REFRACT interaction model through a completely new, purpose-built, exceptionally polished interface, powered by the new REFRACT 2.0 architecture.**

We are not reverting the application to its original implementation.

We are not discarding the existing REFRACT 2.0 interface.

We are separating the experience into two distinct presentation layers:

- **REFRACT:** The primary, accessible, visually compelling experience.
- **Execution Lab:** The existing advanced execution visualization and inspection environment.

Both must operate on the same underlying application state and orchestration engine.

## 2. Repository preservation and preliminary inspection

Before making changes:

1. Inspect the current working tree, branch state and existing commits.
2. Inspect `master:static/index.html` in its entirety.
3. Inspect the original `master:main.py` to understand how the original interface responded to streaming execution.
4. Inspect the current REFRACT 2.0 frontend, event reducer, transport lifecycle, orchestration contracts and implemented architecture document.
5. Identify which existing frontend functionality can be shared between both presentation layers.
6. Preserve the existing implementation through an appropriate Git checkpoint before restructuring the frontend.

The original `master` branch must remain completely untouched.

All new implementation work belongs on `main`.

Do not restore insecure implementation patterns from the original application. The historical implementation is a reference for interaction design, visual hierarchy and product behaviour, not backend architecture.

## 3. Preserve the existing Execution Lab

The current REFRACT 2.0 laboratory must remain available as an advanced interface.

Move its presentation into an appropriately named, self-contained view component without unnecessarily rewriting its internal functionality.

Retain:

- Interactive execution graph.
- Dynamic task and dependency visualization.
- Graph viewport controls.
- Artifact inspection.
- Task inspection.
- Source and revision navigation.
- Semantic comparison.
- Evaluation inspection.
- Replay timeline and scrubbing.
- Resizable panels.
- Existing keyboard accessibility.
- Existing event-derived statistics.

Expose this interface through a clearly named **Execution Lab** navigation control in the primary application.

A dedicated `/lab` route is preferred, provided it integrates cleanly with the existing unified FastAPI application and frontend routing.

Include a corresponding return control in the Execution Lab.

Do not open a separate application instance or establish a second independent execution session.

A user must be able to begin a run in the primary experience, enter the Execution Lab during execution, inspect the underlying graph, and return to the primary experience without losing any state or interrupting execution.

## 4. Shared application architecture

The two interfaces are different presentations of the same execution.

Extract or reorganize shared state where necessary.

The following must not be independently maintained by each view:

- Selected experiment.
- Current source.
- Original source snapshot.
- Active run identity.
- Execution lifecycle.
- Task states.
- Artifact lineage.
- Source revisions.
- Evaluation results.
- Event history.
- Streaming outputs.
- Replay position.
- Execution statistics.
- Cancellation state.
- Transport connection.

There must be one authoritative run state and one active execution transport per run.

Navigation between views must not:

- Initiate another run.
- Duplicate an SSE subscription.
- Consume additional inference requests.
- Reset a recording.
- Restart replay.
- Lose streamed output.
- Reset source revisions.
- Interrupt verification.

Use the existing reducer and contracts wherever possible.

Avoid unnecessary architectural abstractions. This is primarily a presentation-layer redesign.

## 5. Original REFRACT interaction model

The historical application had a very clear interaction model:

- An editable source code editor on the left.
- A vertically arranged agent pipeline on the right.
- A language selector and primary execution button.
- Distinct agent identities and accent colours.
- Streaming agent responses.
- Expandable and collapsible agent outputs.
- Animated transitions between execution states.
- Automatic updates to the code editor as agents produced revised implementations.
- Agent-coloured highlights identifying code modifications.
- Test generation and execution results.
- A compact execution statistics strip.

This interaction model is the reference for the new primary experience.

The user should immediately understand what REFRACT does without inspecting a graph, reading documentation or learning the architecture.

The editor is where the code lives.

The pipeline is where the work happens.

The code changes as the work progresses.

That relationship is the central visual and functional concept of REFRACT.

## 6. Primary desktop composition

Create a new full-viewport, two-column application.

Use the original approximate 44/56 split as the initial composition:

- Left: source editor and code transformation.
- Right: agent execution pipeline.

A restrained, draggable divider may allow the user to adjust the proportions.

The overall structure should resemble:

```text
┌───────────────────────────────────────────────────────────────────┐
│ REFRACT       Experiment / Model       Execution Lab      Status  │
├─────────────────────────────┬─────────────────────────────────────┤
│ SOURCE                      │ AGENT PIPELINE                      │
│                             │                                     │
│                             │ 01  Lead Programmer                 │
│                             │         │                           │
│    Monaco code editor       │ 02  Debugger                        │
│                             │         │                           │
│    Live transformations     │ 03  Performance Optimizer           │
│    Agent-coloured changes   │     Streaming output...             │
│                             │         │                           │
│                             │ 04  Test Engineer                   │
│                             │         │                           │
│                             │ 05  Documentarian                   │
│                             │                                     │
├─────────────────────────────┼─────────────────────────────────────┤
│ Language  Reset   Run       │ Agents       Usage       Elapsed   │
└─────────────────────────────┴─────────────────────────────────────┘
```

This diagram establishes the composition, not the final aesthetic.

Do not recreate the current three-column workstation as the default view.

Do not add a permanent graph canvas or inspector to the primary experience.

Use the available screen space intelligently, particularly on desktop displays.

## 7. Visual identity and design direction

Build a completely new visual system for the primary interface.

The historical REFRACT used:

- Near-black navy backgrounds.
- Cyan accents.
- Distinct colours for individual agents.
- Orbitron display typography.
- JetBrains Mono.
- Subtle technical grid patterns.
- Illuminated processing states.
- Compact developer-oriented controls.

These characteristics gave the application a recognizable identity.

The new application should retain that identity at a conceptual level while substantially improving its visual execution.

The desired aesthetic is a premium scientific software instrument with cinematic execution visualization.

Think of the precision of a professionally designed developer application combined with the visual character of a sophisticated computational experiment.

It must not look like:

- A generic AI-generated SaaS dashboard.
- A collection of interchangeable cards.
- A workflow automation builder.
- An exaggerated gaming HUD.
- A cryptocurrency trading terminal.
- A collection of neon effects applied indiscriminately.
- An unfinished developer debugging interface.

Use deliberate typography, strong alignment, excellent spacing, controlled contrast, exceptional component detail and purposeful motion.

A dark visual identity is appropriate for the primary experience and should be explored as the first direction.

Do not blindly copy the original CSS. Reinterpret it.

### Typography

Use distinct typography for:

- REFRACT branding.
- Interface labels.
- Agent titles.
- Human-readable agent output.
- Source code and technical values.

Monospace typography should be used where it adds meaning, rather than applied to every paragraph indiscriminately.

The wordmark should feel designed rather than like ordinary text in a navbar.

### Colour

Agent identities should be immediately recognizable through consistent accent colours.

For example:

- Lead Programmer / Planner: violet.
- Debugger / Syntax Fixer: cyan.
- Performance Optimizer: amber.
- Reviewer: blue.
- Test Engineer / Verification: green.
- Documentarian: rose.
- Adversarial Specialist: red.

These are starting points, not rigid requirements.

Use accent colours consistently across agent indicators, pipeline transitions, code decorations and revision attribution.

Avoid flooding entire surfaces with saturated colour.

## 8. Source editor experience

The left editor is a primary visual component, not merely a read-only artifact inspector.

Retain Monaco.

The editor should support:

- Proper syntax highlighting.
- Legible line numbers.
- Appropriate font sizing and line spacing.
- Efficient scrolling.
- Language identification.
- Initial sample code.
- Source reset.
- Code selection and copying.
- Editable source when the underlying execution mode permits it.
- Clear indication of the currently displayed source revision.

Preserve the original source internally as an immutable artifact.

Do not confuse immutable execution provenance with a requirement to make the entire primary editing experience read-only.

If the current backend only permits curated experiments, support that restriction honestly for now. Do not silently enable arbitrary public source submission or create a second insecure endpoint merely to imitate the historical editor.

The editor component should nevertheless be designed to accommodate editable source in a later explicitly authorized execution mode.

### Live code transformation

One of the most important features of REFRACT v1 was that the code visibly changed as agents completed their work.

Restore this experience.

When an actual code-producing task emits a validated candidate or revision:

1. Identify the previous displayed revision.
2. Determine the actual source changes.
3. Update the displayed implementation.
4. Highlight the modified regions using the producing agent's accent colour.
5. Bring meaningful changes into view without aggressively overriding user scrolling.
6. Preserve the original source and complete revision history.

Use a proper diff algorithm rather than the original positional line comparison.

Do not invent intermediate revisions or mutate source based on incomplete streamed output.

If an agent only produces an analysis, review, counterexample or test artifact, do not pretend it modified the source.

### Revision navigation

Provide compact, easily understood revision controls.

A user should be able to return to the original source, inspect an earlier revision and return to the latest implementation.

Keep this lightweight.

Do not introduce a permanent row of six complicated tabs into the primary interface.

A compact Original / Latest control, supplemented by revision history when needed, is a suitable starting point.

An optional diff toggle may expose actual changes without replacing the editor's default experience.

## 9. Agent pipeline

The right-hand pipeline is the central storytelling mechanism of the application.

Rebuild it as a purpose-designed execution feed consisting of identifiable specialist stages.

It must be driven by actual task creation, scheduling and execution events from the existing engine.

Do not hardcode a five-agent sequence if the actual run uses a different execution plan.

The pipeline must accommodate:

- Planner tasks.
- Sequential specialist tasks.
- Concurrent specialist tasks.
- Review tasks.
- Code-producing tasks.
- Verification tasks.
- Retried tasks.
- Verification-driven revisions.
- Failed, cancelled or unavailable tasks.

The default experience should present execution as an understandable progression rather than a detailed graph.

### Agent presentation

Each agent should have:

- A distinctive visual identity.
- A clear human-readable name.
- A concise description of its assigned responsibility.
- Its current execution state.
- Its streamed output or structured result.
- An elapsed time where available.
- An expandable detailed view.

Possible states include:

- Waiting.
- Queued.
- Running.
- Complete.
- Failed.
- Cancelled.
- Unavailable.

Only display states supported by actual execution information.

### Streaming

When an agent begins:

- Its stage becomes visually active.
- Its output region opens naturally.
- Streaming content appears as actual inference events arrive.
- A restrained cursor or appropriate activity animation communicates ongoing output.

When an agent finishes:

- Its execution state changes.
- The completed output remains inspectable.
- Any validated source modifications become visible in the editor.
- Execution proceeds to the next eligible task or group of tasks.

The experience should feel alive.

Avoid displaying raw JSON as the primary representation of structured model outputs.

Render actual returned plans, findings, recommendations, code modifications and verification results through appropriate structured components.

All model output must remain safely rendered. Do not reintroduce unsanitized HTML or Markdown injection vulnerabilities.

### Parallel execution

The new engine supports concurrent tasks.

Represent concurrency elegantly within the vertical pipeline.

For example, two independent specialists may appear within a visually connected parallel stage, each with its own streaming output and execution state.

Their downstream consumer should appear after that stage when the actual dependencies permit it.

This should be understandable without the user needing to interpret a full directed acyclic graph.

The Execution Lab already exists for detailed graph inspection.

### Expand and collapse behaviour

Completed agents must remain individually expandable.

During execution, the active stage should receive appropriate visual emphasis.

Avoid letting long agent outputs push the entire experience into an uncontrolled scrolling transcript.

Use sensible default expansion behaviour, preserve manual expansion preferences and provide clear access to completed results.

Auto-scroll should follow the active execution only while the user is following the live output.

If the user deliberately scrolls elsewhere, do not repeatedly steal their scroll position.

## 10. Cross-panel visual coordination

The relationship between the two panels is fundamental.

When an agent produces a code revision, the source editor and pipeline should communicate that event together.

Examples of appropriate coordinated behaviour:

- The active specialist completes its work.
- Its accent colour appears on the affected source lines.
- A compact revision indicator appears near the editor heading.
- The relevant agent briefly indicates that it produced a new implementation.
- Selecting an earlier code-producing agent allows the corresponding revision to be inspected.

This should feel like observing a computational process unfold, rather than reading an ordinary chatbot transcript.

Transitions must correspond to actual execution events.

Do not create decorative animations that falsely imply work, token streaming, code modification or verification.

Respect reduced-motion settings.

## 11. Experiment selection and execution controls

Retain the curated experiment system already implemented in REFRACT 2.0.

However, present it through a compact, intuitive selection control rather than a large laboratory management interface.

The selected experiment should load the relevant source and expose its objective in a concise, accessible manner.

The primary action should be unmistakable:

**Run Pipeline**

The application should also support the appropriate execution lifecycle controls:

- Run.
- Stop.
- Reset.
- Replay, when a recording is available.

Make the distinction between genuine live inference, captured recordings and deterministic development fixtures clear without filling the interface with repetitive disclaimers.

Do not run inference automatically on page load.

Do not introduce additional provider requests for presentation purposes.

Do not hardcode a model identity that differs from the actual execution configuration.

## 12. Verification and results

Verification should appear as a natural part of the pipeline.

When independent tests are available, present:

- Passed and failed case counts.
- Individual acceptance cases.
- Expected and actual results where applicable.
- Relevant errors.
- The final evaluation outcome.

When a verification failure triggers a new revision, the pipeline should make that progression apparent.

The user should be able to observe that the proposed code did not satisfy the required behaviour, that another task attempted a correction, and that verification subsequently ran again.

Do not silently omit failures.

Do not fabricate successful tests.

Do not enable host-side execution.

Do not present deterministic fixtures or unavailable browser evaluation as genuine computational verification.

The current absence of isolated Pyodide execution must not prevent implementing the appropriate visual components and states.

## 13. Compact execution statistics

Retain a restrained execution statistics strip inspired by the historical REFRACT.

Display only meaningful available information, such as:

- Completed tasks.
- Actual elapsed time.
- Source revisions.
- Provider-reported token usage.
- Verification results when relevant.

Avoid exposing every infrastructure quota, reservation, scheduling detail and internal counter in the primary experience.

Such information can remain available within the Execution Lab.

Never substitute streamed character counts for tokens.

Unknown values should not be invented.

## 14. Recorded execution

Recorded runs should work in both presentation layers.

The primary experience should be capable of replaying:

- Agent activation.
- Actual recorded output.
- Code transformations.
- Parallel execution.
- Verification results.
- Revision events.
- Completion.

Use the existing event-driven replay implementation.

Do not create a separate hardcoded animation engine to imitate execution.

Provide compact replay controls when appropriate.

Switching to the Execution Lab during replay must expose the same underlying execution at the same replay position.

## 15. Scope discipline

This task is a frontend experience correction.

Preserve the existing:

- FastAPI backend.
- Orchestration engine.
- Capability registry.
- Event protocol.
- SQLite persistence.
- Inference provider abstraction.
- OpenRouter budget protections.
- Admission controls.
- Ownership controls.
- Turnstile integration.
- Replay infrastructure.
- Railway deployment configuration.
- Browser security boundaries.

Do not rewrite these systems simply because the new frontend has a different layout.

Make only the backend changes that are strictly necessary to support the shared presentation model.

Do not expand the scope into new experiment categories, arbitrary public code execution, historical model benchmarking or major infrastructure changes during this redesign.

Those are separate product milestones.

Do not change the original master branch.

Do not deploy anything.

Do not modify the personal website or its REFRACT exhibition yet.

## 16. Implementation sequence

### Phase A — Preserve and extract

- Create a checkpoint of the current implementation.
- Extract the existing laboratory presentation.
- Establish shared execution state.
- Implement navigation between the two views.
- Verify that the existing laboratory remains operational.

### Phase B — Construct the primary experience

- Build the new visual identity.
- Implement the full-viewport two-column composition.
- Implement the source editor presentation.
- Implement the compact toolbar and execution controls.
- Implement the vertical agent pipeline.
- Integrate existing task and artifact events.

### Phase C — Bring execution to life

- Implement streaming output presentation.
- Implement actual agent-state transitions.
- Implement parallel-stage visualization.
- Implement source revision transitions.
- Implement agent-coloured diff attribution.
- Integrate verification and retry states.
- Integrate replay.

### Phase D — Visual refinement

Perform an extensive desktop visual quality pass.

Evaluate:

- Initial idle state.
- Planner execution.
- Concurrent specialist execution.
- Long streamed outputs.
- Source revision transitions.
- Completed runs.
- Failed runs.
- Verification-driven revisions.
- Recorded playback.
- Navigation between the primary experience and Execution Lab.

Use actual browser rendering and screenshot inspection.

Check at least:

- 1280 × 800.
- 1440 × 900.
- 1920 × 1080.
- 2560 × 1440.

Fix clipping, overflowing panels, awkward typography, inconsistent spacing, poor scroll behaviour, unnecessary empty space and visually disconnected components.

Prioritize desktop execution. Do not expand into a dedicated mobile redesign during this pass.

## 17. Acceptance criteria

The redesign is complete only when:

1. The default experience is recognizably a modern evolution of REFRACT v1.
2. A first-time visitor immediately understands the relationship between the source editor and agent pipeline.
3. The interface has a distinctive and polished visual identity.
4. Actual streamed agent output is presented naturally.
5. Validated code revisions visibly update the editor with meaningful attribution.
6. Parallel tasks remain understandable without requiring graph interpretation.
7. Verification and revision outcomes are accurately communicated.
8. The existing Execution Lab remains accessible and functional.
9. Switching views preserves active execution and replay state.
10. No duplicate inference requests or transport subscriptions are introduced.
11. Existing security boundaries and budget protections remain intact.
12. Existing automated tests continue passing.
13. New tests cover shared state, navigation, streaming presentation and revision handling.
14. Desktop browser screenshots have been inspected and refinements applied.

## 18. Final instructions

Do not deliver a superficial reskin of the current laboratory.

Do not simply copy the original HTML and CSS into the new codebase.

Do not turn this into another architecture exercise.

Build the primary experience as a deliberate, cohesive, purpose-built product interface.

The original REFRACT had a compelling interaction model. REFRACT 2.0 has a stronger technical foundation. Our objective is to combine those strengths rather than sacrifice one for the other.

Proceed with implementation, testing and visual refinement. Work through the phases without repeatedly stopping for approval on minor implementation decisions.

Commit each completed, tested phase with a meaningful commit message and push `main` after verifying that doing so will not trigger an unintended deployment.

Keep `master` preserved.

Do not deploy to Railway or modify DNS.

At completion, provide a concise implementation summary, test results, commit references, screenshots of both interfaces, and any remaining genuine limitations.