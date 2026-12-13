# REFRACT 2.0 — Architecture and Implementation Specification

## 01. Repository preservation

Repository: https://github.com/sm1else-bot/refract

The existing `master` branch contains the original REFRACT prototype. It is historically significant and must remain intact.

Before implementation:

- Inspect the complete repository, existing branches, commit history and working tree.
- Record the current HEAD of `master`.
- Preserve all existing commits, files and functionality on `master`.
- Create a new `main` branch originating from the current `master` HEAD.
- Perform all subsequent development exclusively on `main`.
- If `main` already exists, inspect its contents before proceeding. Do not overwrite existing work.
- Do not merge changes back into `master`.
- Do not squash, rewrite or otherwise alter historical commits.
- Do not change the remote default branch or deploy anything without explicit approval.

REFRACT 2.0 is a ground-up architectural rewrite. Existing implementation details are not binding. Reuse useful components only where they genuinely serve the new architecture.

---

## 02. Product philosophy

REFRACT is an interactive educational laboratory demonstrating the capabilities of contemporary large language models in software engineering.

It is **not** an AI coding assistant, IDE replacement, commercial developer tool, autonomous software development platform or productivity product.

Its primary purpose is to demonstrate how substantially LLM capabilities have evolved, particularly in:

- Program comprehension.
- Logical reasoning.
- Software construction.
- Algorithmic optimization.
- Error identification.
- Adversarial criticism.
- Collaborative problem solving.
- Self-correction.
- Empirically verifiable outcomes.

The orchestration is the centerpiece of the experience. Source code is the medium through which intelligence is demonstrated.

A visitor should be able to understand what the system is doing, why it invokes particular specialists, how information moves through the system, what changes are proposed, and whether those changes actually work.

Avoid anthropomorphic agent personalities, fictional conversations, simulated reasoning, fabricated intelligence metrics and decorative AI theatrics.

The application should expose genuine observable computational behavior.

---

## 03. Technology stack

Use the following stack unless repository inspection reveals a compelling technical reason to change a component.

### Frontend

- Svelte 5.
- TypeScript in strict mode.
- Vite.
- Svelte Flow / `@xyflow/svelte` for the orchestration canvas.
- Monaco Editor for source code, revisions and comparisons.
- Lucide icons.
- CSS custom properties for design tokens.
- Carefully authored CSS and Svelte transitions.

Avoid generic component-library aesthetics. Build a cohesive, purpose-designed interface.

### Backend

- Python 3.12 or a compatible supported Python version.
- FastAPI.
- Pydantic.
- HTTPX asynchronous streaming client.
- Uvicorn.
- SQLite for persistent execution accounting and lightweight experiment metadata.
- Structured logging.
- Server-Sent Events for real-time execution telemetry.

Do not introduce LangChain, CrewAI, AutoGen or another heavyweight orchestration framework.

The orchestration engine itself is an important engineering component of this project and should be explicitly implemented, understandable, inspectable and independently testable.

### Infrastructure

- Railway for backend deployment.
- Existing GitHub Pages infrastructure for the eventual public frontend at `projects.jessenth.com/refract/`.
- OpenRouter for hosted LLM inference.
- Cloudflare Turnstile for public execution protection.
- A persistent Railway volume for SQLite.
- Browser-side isolated Python execution for public computational experiments, with server-side execution disabled unless a genuinely isolated execution service is introduced later.

The architecture must support local development without requiring production infrastructure.

---

## 04. Repository organization

Create a clean separation between experimental definitions, orchestration, inference, verification, persistence, API transport and presentation.

Suggested structure:

```text
refract/
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── api/
│   │   ├── orchestration/
│   │   │   ├── engine.py
│   │   │   ├── planner.py
│   │   │   ├── scheduler.py
│   │   │   ├── graph.py
│   │   │   ├── context.py
│   │   │   ├── policies.py
│   │   │   └── state.py
│   │   ├── agents/
│   │   ├── inference/
│   │   ├── experiments/
│   │   ├── evaluation/
│   │   ├── events/
│   │   ├── persistence/
│   │   ├── security/
│   │   └── schemas/
│   ├── tests/
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── graph/
│   │   │   ├── editor/
│   │   │   ├── inspector/
│   │   │   ├── experiments/
│   │   │   ├── evaluation/
│   │   │   └── shared/
│   │   ├── stores/
│   │   ├── workers/
│   │   ├── routes/
│   │   ├── lib/
│   │   ├── types/
│   │   └── styles/
│   ├── tests/
│   └── package.json
├── experiments/
├── fixtures/
├── docs/
├── .env.example
├── railway.toml
└── README.md
```

This structure is directional rather than an instruction to create dozens of unnecessary empty files.

Prefer cohesive modules with explicit responsibilities.

---

## 05. Experimental framework

REFRACT should expose four first-class experiment categories.

### A. Debugging

Input consists of deliberately defective Python programs.

The system must:

1. Analyze the intended behavior.
2. Identify suspected defects.
3. Formulate testable hypotheses.
4. Propose targeted corrections.
5. Evaluate the corrections against predefined test cases.
6. Revise unsuccessful solutions within the execution budget.
7. Present the final result alongside the original implementation.

Design challenges involving nontrivial logical defects, incorrect boundary conditions, state management errors and misleading apparent symptoms.

Do not reduce this experiment to fixing syntax errors.

### B. Optimization

Input consists of correct but computationally inefficient programs.

The system must:

1. Identify performance bottlenecks.
2. Propose algorithmic improvements.
3. Preserve observable program behavior.
4. Evaluate original and revised implementations against identical workloads.
5. Measure actual performance.
6. Explain relevant trade-offs.

Distinguish empirical runtime measurements from theoretical complexity assessments.

A model claiming that an implementation is faster is not evidence that it is faster.

### C. Synthesis

Input consists of a precise software specification without an existing implementation.

The system must:

1. Interpret requirements.
2. Decompose the problem.
3. Design an implementation.
4. Generate code.
5. Validate correctness against predefined acceptance criteria.
6. Revise where necessary.

Initial synthesis tasks should be bounded, self-contained programming problems rather than entire web applications or large software systems.

### D. Adversarial Review

One specialist produces or modifies an implementation. Another independently attempts to identify invalid assumptions, counterexamples and edge cases.

The system must:

1. Establish an initial solution.
2. Conduct independent criticism.
3. Produce concrete counterexamples where possible.
4. Verify those counterexamples computationally.
5. Request revisions where warranted.
6. Re-evaluate the revised implementation.

The purpose is to demonstrate self-correction and productive disagreement.

Do not manufacture disagreement for visual interest.

### Experiment definitions

Each curated experiment should be represented by a versioned, structured definition containing:

- Stable experiment ID.
- Category.
- Title.
- Description.
- Difficulty.
- Programming language.
- Initial source code or specification.
- Functional requirements.
- Expected behavior.
- Public example inputs.
- Evaluation cases.
- Execution limits.
- Allowed agent capabilities.
- Maximum inference budget.
- Expected output artifact types.

Keep experiment content separate from implementation code.

Initially support Python exclusively. Do not advertise unsupported language execution.

---

## 06. Adaptive multi-agent orchestration

The original REFRACT used five sequential LLM agents with predefined roles. REFRACT 2.0 must use a bounded adaptive orchestration graph.

The system has two distinct layers:

### Layer A: Intelligence layer

LLMs perform planning, programming, analysis, criticism and specialist tasks.

### Layer B: Deterministic control layer

Conventional software validates orchestration decisions, schedules approved tasks, enforces budgets, maintains state, dispatches execution requests and records results.

The LLM must never have unrestricted authority over execution.

### Agent roster

Implement a registry of specialist capabilities.

| Specialist | Responsibility |
|---|---|
| Architect | Requirements interpretation, decomposition and design |
| Programmer | Implementation and targeted code modifications |
| Debugger | Fault isolation and root-cause analysis |
| Optimizer | Algorithmic and computational efficiency |
| Reviewer | Independent correctness and quality review |
| Adversary | Counterexamples, edge cases and invalid assumptions |
| Test Engineer | Supplemental test generation |
| Documentarian | Technical explanation and final result synthesis |

The roster is not a mandatory sequence. An experiment may invoke only two specialists or several specialists depending on the problem.

Agents are scoped computational tasks with role-specific instructions, input artifacts, output contracts and resource budgets.

They are not persistent fictional characters.

### Planner

The planner analyzes the experiment and proposes an initial execution graph.

Its structured output should specify:

- Selected specialists.
- Task objectives.
- Expected artifacts.
- Dependencies.
- Parallelizable tasks.
- Validation requirements.
- Completion criteria.

Validate this proposal against a strict schema.

Reject unknown capabilities, invalid dependencies, cycles in a proposed execution batch, excessive fan-out and actions exceeding the remaining budget.

The planner must not directly construct arbitrary prompts, invoke external tools, execute code, modify configuration or override execution policies.

### Scheduler

The deterministic scheduler must:

- Resolve task dependencies.
- Identify runnable tasks.
- Dispatch independent tasks concurrently where appropriate.
- Apply concurrency limits.
- Enforce deadlines.
- Track inference consumption.
- Handle failures.
- Support cancellation.
- Collect and validate returned artifacts.
- Trigger permitted replanning or revisions.

Avoid unnecessary inference calls simply to determine deterministic state transitions.

### Dynamic graph

The execution graph may expand during a run.

For example:

```text
Experiment
    ↓
Planner
    ├── Debugger
    └── Reviewer
           ↓
    Proposed correction
           ↓
      Verification
           ↓
    Failed evaluation
           ↓
       Revision task
           ↓
      Verification
           ↓
       Final result
```

Represent retries and revisions as new task instances referencing preceding instances.

Maintain an acyclic execution history even when the visualization communicates iterative feedback.

Each node must correspond to a real scheduled or completed computational task.

Each edge must correspond to a real dependency, artifact transfer or validation relationship.

Never generate graph activity that is unrelated to actual execution.

---

## 07. Artifact-oriented communication

Do not reproduce the original system's increasingly large concatenated Markdown conversations.

Use structured, versioned artifacts.

Artifact types should include:

- Original source.
- Problem specification.
- Execution plan.
- Analysis.
- Defect hypothesis.
- Proposed patch.
- Complete code revision.
- Test suite.
- Counterexample.
- Review finding.
- Evaluation result.
- Benchmark result.
- Final explanation.

Each artifact requires:

- Unique ID.
- Run ID.
- Producing task ID.
- Artifact type.
- Schema version.
- Parent artifact references.
- Creation timestamp.
- Content.
- Validation status.

An agent receives only the artifacts necessary for its assigned task.

Preserve original source code immutably.

Code changes must produce new revisions rather than overwrite previous versions.

Record the lineage of every revision.

Parallel specialists working on the same revision should not blindly overwrite each other's changes. Their proposals must be explicitly reconciled or evaluated as alternatives.

The frontend must be able to reconstruct how the final result emerged from the initial input.

---

## 08. LLM inference architecture

Implement a provider abstraction with OpenRouter as the initial production provider.

Support:

- Streaming responses.
- Structured outputs where available.
- Explicit model selection.
- Usage reporting.
- Provider error classification.
- Request deadlines.
- Cancellation.
- Bounded retries.
- Mock responses for deterministic testing.

Use environment variables for configuration.

Suggested variables:

```env
LLM_PROVIDER=openrouter
OPENROUTER_API_KEY=
OPENROUTER_MODEL=
OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
MAX_MODEL_CALLS_PER_RUN=8
MAX_CONCURRENT_MODEL_CALLS=3
MAX_DAILY_MODEL_CALLS=600
MAX_RUN_DURATION_SECONDS=180
```

Discover an appropriate currently available free coding-capable model through OpenRouter's documented model metadata.

Prefer an explicitly selected model for reproducible experiments.

Support `openrouter/free` as an optional configuration, not an implicit fallback.

Never silently route requests to paid models.

Verify model eligibility before enabling production inference.

Do not expose provider credentials, raw authorization headers or internal configuration to the frontend.

Use structured task outputs wherever supported. Where native structured outputs are unavailable, implement strict parsing and bounded repair attempts.

Malformed or truncated responses must result in explicit task failures or controlled retries, not silent successful completion.

Record the actual model used, provider-reported token usage, elapsed inference time and completion status.

Do not estimate token counts from character length and present them as actual token counts.

---

## 09. Resource budgets

Public inference is a limited shared resource.

The original five-agent prototype consumed approximately five requests per execution. Adaptive execution may consume more.

Enforce quotas based on **actual upstream model calls**, not merely completed experiment runs.

Initial configurable production defaults:

| Resource | Limit |
|---|---|
| Daily upstream calls | 600 |
| Calls per experiment | 8 |
| Concurrent public runs | 3 |
| Concurrent upstream calls | 3 |
| Public runs per visitor | 3 per hour |
| Custom source input | 10,000 characters |
| Total experiment duration | 180 seconds |
| Automatic retry attempts | Strictly bounded within the call budget |

Implement atomic budget reservations before dispatching upstream requests.

Account for failed requests, retries and cancelled upstream calls conservatively.

Persistent counters must survive Railway restarts.

The public run budget must never exceed the configured daily allowance even when multiple visitors initiate runs concurrently.

Do not implement a naïve in-memory counter as the sole enforcement mechanism.

When a budget is exhausted, provide a concise, polished interface state directing visitors toward recorded experiments.

---

## 10. Security architecture

This application will be accessible to anonymous internet visitors. Security is a functional requirement, not optional deployment polish.

### Public execution protection

Implement:

- Server-verified Cloudflare Turnstile.
- Visitor and IP-based rate limiting.
- Persistent global request accounting.
- Strict input validation.
- Request body size limits.
- Global concurrency control.
- Bounded execution queues.
- Explicit CORS origin allowlisting.
- Restricted production API configuration.

Rate-limit all applicable execution endpoints, not only the frontend's Run button.

Do not rely on untrusted forwarded IP headers or browser-generated visitor identifiers as the sole abuse protection.

Local development may use an explicitly enabled development verification mode. Production must refuse to start with insecure development bypasses enabled.

### Arbitrary code execution

The original prototype executed visitor-influenced Python through subprocesses on the FastAPI host.

Do not preserve this behavior.

Under no circumstances should public submitted code, model-generated code or generated tests execute directly on the Railway application host.

Do not consider temporary directories, subprocess timeouts, environment sanitization or Python import restrictions sufficient isolation.

### Browser execution

Initially use a dedicated Python execution worker based on Pyodide.

Treat generated code as hostile.

Design browser execution around a separate isolated execution context with:

- No application credentials.
- No access to the main application DOM.
- No access to privileged browser storage.
- Restricted network capabilities.
- Fresh execution state per run.
- Bounded input and output.
- Hard termination on timeout.
- Explicit resource management.
- Strictly validated worker messages.

Where necessary, host the execution context on a separate origin with an appropriate restrictive content security policy.

Do not claim browser-based verification provides tamper-proof server-side evaluation. Browser-generated results are suitable for this educational experience but must be distinguished from independently trusted evaluation results.

No model-generated HTML should be rendered without sanitization.

Disable or remove unnecessary debug execution endpoints.

Never log submitted source code, credentials or full prompts by default.

---

## 11. Verification and experimental rigor

The educational premise depends on observable evidence.

Generated code looking plausible is not sufficient.

### Functional verification

Run predefined evaluation cases against candidate revisions.

Distinguish:

- Passed tests.
- Failed assertions.
- Runtime errors.
- Syntax errors.
- Timeouts.
- Unsupported dependencies.
- Evaluation unavailable.

Maintain predefined evaluation cases independently of LLM-generated tests.

The model should not be able to modify the evaluation criteria to make its own solution pass.

Supplemental tests generated by a specialist may provide additional evidence but must not replace the predefined evaluation suite.

Do not describe evaluation cases shipped to the browser as secret or tamper-proof.

### Performance verification

For optimization experiments:

- Use identical inputs for original and revised implementations.
- Execute warm-up iterations.
- Use repeated measurements.
- Report median execution time.
- Include variability where meaningful.
- Verify output equivalence.
- Identify the execution environment.
- Separate initialization overhead from measured algorithm runtime.
- Avoid claims unsupported by the measured data.

Do not display fabricated speedups, complexity improvements or memory usage.

Only report memory measurements if reliable measurement is actually implemented.

### Final evaluation

Test the final code revision, not merely an intermediate revision.

A run can conclude with:

- Verified solution.
- Partially verified solution.
- Failed verification.
- Incomplete execution.
- Budget exhausted.
- Cancelled execution.

Not every experiment needs to succeed. Honest failure is educationally valuable.

---

## 12. Event-driven execution telemetry

Implement a versioned event protocol that drives the frontend.

Suggested events:

```text
run.created
run.started
plan.proposed
plan.validated
graph.updated
task.created
task.queued
task.started
task.output.delta
task.artifact.created
task.completed
task.failed
task.cancelled
artifact.transferred
revision.created
evaluation.requested
evaluation.started
evaluation.completed
revision.requested
budget.updated
run.completed
run.failed
run.cancelled
```

Every event should include:

- Schema version.
- Run ID.
- Monotonic sequence number.
- Timestamp.
- Event type.
- Typed payload.

Use the same event protocol for live execution, deterministic fixtures and recorded experiment playback.

The frontend should derive its displayed graph, inspector contents, code revisions, progress, metrics and final result from these events.

Do not maintain disconnected simulated frontend state.

Handle incomplete SSE messages, fragmented UTF-8, connection loss, terminal events and reconnection behavior correctly.

Implement periodic heartbeat events where appropriate.

Batch high-frequency token updates to avoid expensive frontend rendering on every token.

Cancellation should stop scheduling additional tasks and abort in-flight inference where supported.

---

## 13. Recorded experiments

Recorded execution is a first-class feature, not an emergency placeholder.

A visitor should be able to experience REFRACT without waiting for inference or consuming the public quota.

Implement a replay controller operating on actual captured event streams.

Support:

- Play.
- Pause.
- Restart.
- Playback speed.
- Timeline scrubbing.
- Inspecting completed tasks.
- Revisiting code revisions.
- Stepping through meaningful execution events.

Recorded execution must use the same graph and interface components as live execution.

Clearly but unobtrusively identify the mode as **Recorded run** or **Live experiment**.

Do not cover the interface with explanatory disclaimers.

Capture genuine model runs and preserve their actual outputs, failures, corrections and verification results.

Development fixtures may be synthetic for testing purposes but must not be represented as genuine recorded model executions.

---

## 14. Visual design direction

The interface is an essential deliverable.

The original REFRACT used a dark cyberpunk aesthetic. Do not carry that visual direction forward.

REFRACT 2.0 should feel like premium scientific and engineering software designed with the visual refinement of an Apple first-party application.

Think of the precision of Instruments, the compositional clarity of Final Cut Pro, and the restraint of Apple's developer tools.

It should not resemble a generic SaaS dashboard or a hastily generated AI application.

### Design principles

- Exceptional typography.
- Deliberate spacing.
- Strong information hierarchy.
- Precise alignment.
- Restrained color.
- Beautifully composed empty states.
- Lightweight interaction chrome.
- Purposeful animation.
- High information density without clutter.
- Consistent interaction behavior.

Use a predominantly light, warm-neutral visual system for the standalone application.

Suggested starting tokens:

```css
--canvas: #f7f8fa;
--surface: #ffffff;
--surface-secondary: #f0f2f5;
--text-primary: #18202b;
--text-secondary: #657181;
--text-tertiary: #929ba8;
--border: #e0e4e9;
--accent: #2563eb;
--success: #16835b;
--warning: #b7791f;
--error: #c44444;
```

Refine these through actual rendered design inspection.

Use a high-quality system sans-serif stack, with a carefully selected monospace for source code and numerical telemetry.

Do not use proprietary Apple fonts without appropriate licensing.

### Explicitly avoid

- Neon cyberpunk colors.
- Gradients covering every surface.
- Excessive rounded cards.
- Unnecessary pills and badges.
- Glassmorphism everywhere.
- Large decorative icons.
- Huge dashboard KPI cards.
- AI sparkle iconography.
- Oversized landing-page marketing copy.
- Gratuitous explanatory text.
- Excessive animation.
- Generic admin-dashboard sidebars.
- Unnecessary shadows.

The application should look expensive because its composition, typography and interactions are excellent, not because it contains numerous visual effects.

---

## 15. Application layout

Create a desktop-first, full-viewport laboratory workspace.

### A. Global toolbar

A compact horizontal toolbar containing:

- REFRACT wordmark.
- Experiment selector.
- Current experiment title.
- Live / Recorded mode.
- Primary Run action.
- Stop action during execution.
- Minimal execution status.
- Secondary settings controls.

Do not dedicate a large portion of the viewport to branding.

### B. Primary workspace

Use three horizontally arranged, independently resizable panels.

Recommended initial proportions:

- Source and revisions: 28%.
- Orchestration canvas: 46%.
- Inspector: 26%.

The orchestration canvas should receive the greatest visual emphasis.

All panels must have well-defined minimum sizes.

Resizing must not break the editor, graph, inspector or overall layout.

Use subtle separators and native-feeling drag handles.

### C. Source and revisions panel

Use Monaco Editor with a custom theme matching the overall visual identity.

Provide:

- Original source.
- Current revision.
- Before/after comparison.
- Revision history.
- Generated tests.
- Relevant experiment specification.

Use a compact segmented control or similarly refined navigation pattern.

The source must not be automatically overwritten in a way that prevents inspection of earlier revisions.

Selecting a revision should expose its producing agent and verification state.

Use meaningful diff visualization rather than the original prototype's positional line comparison.

### D. Orchestration canvas

This is the application's primary visual experience.

The canvas should be spacious, calm and visually legible.

Use a subtle dot grid or similarly understated spatial reference.

Support:

- Pan.
- Zoom.
- Fit to view.
- Node selection.
- Edge selection.
- Automatic layout.
- Stable graph expansion.
- Accessible keyboard interaction.

Avoid a force-directed graph that constantly rearranges itself.

Use a deterministic hierarchical layout with stable positions for existing nodes wherever possible.

New tasks should enter the graph gracefully without violently displacing the entire structure.

### E. Inspector panel

The inspector changes according to the selected object.

For a task, expose:

- Specialist name.
- Assigned objective.
- Execution status.
- Input artifacts.
- Explicit model-generated analysis or explanation.
- Output artifacts.
- Produced revisions.
- Evaluation findings.
- Model identity.
- Actual usage.
- Elapsed time.

For an edge, expose:

- Source task.
- Destination task.
- Dependency relationship.
- Transferred artifact.
- Relevant artifact preview.

For a revision, expose:

- Producing task.
- Parent revision.
- Change summary.
- Diff.
- Verification state.

Display actual observable model outputs and decisions. Do not imply access to private model chain-of-thought.

### F. Bottom execution strip

Create a compact, integrated horizontal execution summary.

Include applicable metrics such as:

- Elapsed time.
- Model calls.
- Tests passed.
- Revisions.
- Token usage.
- Remaining execution budget.

For optimization experiments, additionally surface measured speedup.

Do not display irrelevant metrics as empty dashboard cards.

In recorded mode, integrate playback controls and the execution timeline into this area.

---

## 16. Graph visual language

The graph must communicate execution semantics immediately.

Use carefully designed custom nodes.

A task node should communicate:

- Specialist capability.
- Brief task objective.
- Execution state.
- Elapsed time where applicable.
- Number or type of produced artifacts.

Use restrained, role-specific accent colors rather than fully colored nodes.

Suggested states:

- Pending.
- Queued.
- Running.
- Completed.
- Failed.
- Cancelled.
- Awaiting verification.

A running node may use a subtle animated perimeter or progress treatment.

Completed nodes should become calm and static.

Failed nodes should show a meaningful failure indicator without turning the entire canvas red.

### Edges

Distinguish:

- Task dependencies.
- Artifact transfers.
- Verification requests.
- Revision relationships.

Animate small traveling particles or directional motion only during genuine information transfers.

The animation should make data movement understandable.

Do not animate every edge indefinitely.

### Graph inspection

Clicking a node or edge must update the inspector.

Highlight the selected object's immediate dependencies while gently de-emphasizing unrelated graph elements.

Provide an understandable visual treatment for revisions and repeated specialist invocations.

The user should be able to follow an experiment without reading every model response.

---

## 17. Motion and interaction quality

Motion should be exceptional but restrained.

Use motion to communicate state changes, spatial relationships and execution progress.

Recommended timing:

- Hover and press feedback: 100–150ms.
- Selection transitions: 150–220ms.
- Inspector content transitions: 180–250ms.
- New graph node appearance: 250–400ms.
- Graph position transitions: 300–450ms.

Prefer opacity, transform and subtle geometric interpolation.

Avoid continuous pulsation, exaggerated spring animations and full-screen transitions.

Respect reduced-motion preferences.

Never compromise graph usability for animation.

Implement polished:

- Hover states.
- Focus states.
- Press states.
- Loading states.
- Disabled states.
- Error recovery.
- Selection states.
- Empty states.
- Drag interactions.
- Keyboard navigation.

Every visible interactive element must perform a genuine action.

---

## 18. Initial experience

The first impression must be immediately engaging.

Do not open the application to a blank editor and empty graph.

On initial load:

- Select the flagship curated debugging experiment.
- Populate the source panel with its actual defective program.
- Display its specification and expected behavior.
- Provide an available recorded execution.
- Present a clear Run Live action.
- Make the orchestration graph visually understandable before execution begins.

Recorded execution should be available immediately without loading a heavyweight runtime or contacting an LLM.

Never automatically initiate paid or quota-consuming inference when a visitor loads the page.

Live execution must require explicit user action.

---

## 19. Historical and methodological comparisons

Design the architecture to support controlled comparisons between model generations and orchestration strategies.

Future comparison dimensions:

- Older versus contemporary models.
- Single-agent versus multi-agent execution.
- Fixed orchestration versus adaptive orchestration.
- First-attempt solution versus revised solution.
- Correctness versus inference cost.
- Runtime improvement versus inference overhead.

Comparisons must use identical experiment definitions and evaluation criteria.

Record:

- Exact model identifier.
- Experiment version.
- Orchestration policy version.
- Prompt version.
- Evaluation configuration.
- Inference budget.
- Measured outcomes.

Do not introduce a historical comparison interface populated by invented results.

Historical comparisons may be added after the core execution architecture is validated and genuine comparative runs have been collected.

---

## 20. Deployment architecture

Prepare the application for Railway deployment without actually deploying.

### Backend requirements

- Bind to `0.0.0.0`.
- Respect the Railway-provided `PORT`.
- Provide a lightweight health endpoint.
- Support persistent SQLite storage through a mounted volume.
- Implement graceful shutdown.
- Handle active execution cancellation.
- Run as a non-root container user where practical.
- Use a reproducible dependency installation process.
- Validate required production environment variables at startup.

### Frontend requirements

Support both:

- Local standalone development.
- Static deployment under `/refract/`.

Do not assume the frontend is hosted at a domain root.

Use configurable API base URLs.

Verify assets, editor workers, runtime workers and routing under a nested deployment path.

Prepare a production build suitable for the existing projects website.

Do not modify the separate projects website repository during this initial implementation.

---

## 21. Testing strategy

Testing is required throughout implementation.

### Backend unit tests

Cover:

- Agent registry.
- Plan validation.
- Dependency resolution.
- Cycle detection.
- Task scheduling.
- Concurrent task execution.
- Artifact lineage.
- Context construction.
- Budget reservations.
- Budget exhaustion.
- Malformed model outputs.
- Upstream failures.
- Retry accounting.
- Cancellation.
- Event ordering.
- Rate limiting.
- Persistence across restarts.

### Frontend tests

Cover:

- Event-driven state reconstruction.
- Graph expansion.
- Node and edge inspection.
- Revision selection.
- Live execution state transitions.
- Recorded execution controls.
- Failure states.
- Cancellation.
- Panel resizing.
- Nested deployment paths.

### Integration tests

Use a deterministic mock inference provider to validate:

1. Successful execution.
2. Failed candidate verification followed by successful revision.
3. Parallel specialist execution.
4. Invalid planner output.
5. Upstream rate-limit response.
6. Budget exhaustion.
7. User cancellation.
8. Stream interruption.
9. Malformed inference response.
10. Failed final verification.

Mocks must exercise the genuine orchestration engine and event protocol.

Do not implement a separate fake engine solely for frontend demonstrations.

### Security tests

Verify:

- Public execution cannot bypass bot verification in production.
- Concurrent requests cannot exceed global budgets.
- Untrusted model output cannot inject executable HTML.
- Arbitrary submitted Python never executes on the Railway host.
- Provider credentials never enter frontend bundles or public responses.
- Invalid origins and oversized inputs are handled correctly.
- Browser execution cannot access privileged application data.
- Cancellation and timeouts release resources.

---

## 22. Implementation milestones

### Milestone 00 — Preservation and architectural foundation

- Preserve `master`.
- Create `main`.
- Record original commit identity.
- Establish project structure.
- Document architecture and security boundaries.
- Initialize backend and frontend development environments.
- Establish testing infrastructure.

### Milestone 01 — Execution engine

Implement:

- Agent registry.
- Structured planner.
- Graph validation.
- Scheduler.
- Artifact registry.
- Revision lineage.
- Execution policies.
- Inference abstraction.
- Event protocol.
- Cancellation.
- Deterministic test fixtures.

Demonstrate adaptive orchestration through automated tests before depending on the interface.

### Milestone 02 — Visual laboratory

Implement the premium desktop application shell:

- Toolbar.
- Resizable three-panel workspace.
- Monaco integration.
- Interactive orchestration graph.
- Inspector.
- Revision navigation.
- Execution telemetry.
- Recorded execution controller.

Drive the interface through the actual event protocol.

Perform extensive rendered visual inspection.

### Milestone 03 — Flagship debugging experiment

Implement one exceptionally strong curated debugging experiment.

It must demonstrate:

- Genuine model planning.
- Meaningful specialist selection.
- Code analysis.
- Proposed revision.
- Computational verification.
- Revision on failure where warranted.
- Final evaluation.
- Inspectable artifact lineage.

Integrate isolated browser-side evaluation.

Capture a genuine recorded execution when authorized inference credentials are available.

### Milestone 04 — Additional experimental categories

Extend the same execution infrastructure to:

- Optimization.
- Synthesis.
- Adversarial review.

Do not create independent orchestration implementations for each category.

Implement measured performance comparisons and computationally verified counterexamples.

### Milestone 05 — Public deployment hardening

Implement:

- Turnstile verification.
- Persistent quotas.
- Rate limiting.
- OpenRouter model eligibility enforcement.
- Production configuration validation.
- Railway deployment configuration.
- Static frontend production build.
- Error handling.
- Resource cleanup.
- Final security testing.

Do not deploy until instructed.

### Milestone 06 — Final visual refinement

Audit the application as a finished premium product.

Inspect desktop viewports including:

- 1440 × 900.
- 1920 × 1080.
- 1280 × 800.
- 2560 × 1440.

Validate:

- Typography.
- Alignment.
- Spacing.
- Panel proportions.
- Graph readability.
- Graph animation.
- Inspector density.
- Editor consistency.
- Resizing.
- Overflow.
- Loading states.
- Failure states.
- Long outputs.
- Complex graphs.

Do not merely verify that the interface renders without errors.

Refine it until it looks intentionally designed.

Mobile-specific redesign is not part of this initial implementation, but avoid architectural decisions that make future responsive support unnecessarily difficult.

---

## 23. Engineering constraints

- Preserve `master` without modifications.
- Develop exclusively on `main`.
- No fabricated model outputs.
- No fabricated execution metrics.
- No fake orchestration graph.
- No unrestricted execution of generated code.
- No exposed credentials.
- No paid inference fallback.
- No uncontrolled agent loops.
- No unnecessary framework dependencies.
- No generic AI-generated dashboard aesthetics.
- No excessive explanatory copy or disclaimers.
- No unrelated modifications to other repositories.
- No changes to jessenth.com or projects.jessenth.com yet.
- No deployment without approval.

Prefer explicit, maintainable engineering over premature abstractions.

Do not create elaborate infrastructure for hypothetical future features.

Every architectural component should contribute to REFRACT's educational objective.

---

## 24. Definition of success

REFRACT 2.0 succeeds when a visitor can select a programming experiment, watch a real multi-agent system dynamically construct and execute a plan, inspect the transfer of information between specialists, examine successive source revisions, and observe computational evidence of success or failure.

The visitor should leave with a substantially clearer understanding of what modern LLMs are capable of doing in software engineering.

The visual experience should be polished enough to stand alongside premium professional engineering software.

The orchestration engine should be substantive enough that inspecting the repository is as rewarding as using the application.

---

## 25. Instructions for the initial implementation pass

Begin by inspecting the existing repository and completing Milestone 00.

Then implement Milestone 01 with comprehensive deterministic tests, followed by the Milestone 02 visual laboratory.

Create a detailed `docs/architecture.md` documenting the actual implemented architecture, contracts, security boundaries and important design decisions.

Use incremental, descriptive commits on `main`.

Do not spend the initial implementation pass prematurely expanding all four experimental categories.

Prioritize the foundational orchestration system and an extraordinary visual experience.

If production credentials are unavailable, develop and validate against the deterministic mock provider. Do not request credentials until genuine live inference testing is necessary.

Launch the local application, inspect the rendered interface using available browser tooling, and iteratively refine the visual design.

At the end of the initial pass, report:

- Original preserved `master` commit.
- Current `main` commit.
- Implemented architectural components.
- Actual test results.
- Local application URL.
- Rendered application screenshots.
- Remaining milestones.
- Any deviations from this specification and their technical justification.

Stop before public deployment.