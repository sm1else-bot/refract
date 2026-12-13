# REFRACT 2.0: implemented architecture

This document describes the initial foundation and visual laboratory, not a claim that every product milestone is complete. The application is an educational instrument for observing software experiments. A language model proposes work; deterministic software controls it.

## Preservation and scope

The original `master` and `origin/master` remain at `64f243f79da055990e1bf494ce1b18edbecf0aa2`. Their one-commit history and six tracked files were inspected before `main` was created at the same commit. All rewrite commits are on `main`. No remote branch, default branch, domain, deployment, or adjacent website has been modified.

The original subprocess test runner, debug execution endpoint, concatenated conversation pipeline, and unsanitized Markdown renderer are removed on `main`. They remain accessible through the historical branch.

The latest architecture overrides take precedence: a unified FastAPI application, native Railway Railpack builds, relative API URLs, no Docker requirement, no separate frontend hosting, and no nested deployment path. Intended eventual domain: `refract.jessenth.com`.

## Repository map

| Boundary | Implementation |
| --- | --- |
| Configuration and production validation | `backend/app/config.py` |
| Versioned models and event payloads | `contracts.py`, `event_payloads.py` |
| Capability registry, DAG policy and scoped context | `orchestration.py` |
| Execution lifecycle and adaptive revisions | `engine.py` |
| Inference interface and OpenRouter streaming | `inference/provider.py` |
| Explicit deterministic inference double | `inference/mock.py` |
| SQLite reservations, admissions, transport throttling and event storage | `persistence.py` |
| HTTP, SSE, ownership and static assets | `main.py` |
| Structured application logs | `logging_config.py` |
| Curated, independently versioned content | `experiments/interval-union.v1.json` |
| Event reducer and SSE lifecycle | `frontend/src/lib/` |
| Editor, graph and graph viewport | `frontend/src/components/` |
| Laboratory composition and interaction | `frontend/src/App.svelte` |
| Native build and unified serving | `scripts/build.py`, `scripts/serve.py` |

The small backend deliberately uses cohesive modules rather than many mostly empty subpackages. There is one engine for all future experiment categories.

## Control and execution

1. HTTP admission validates the experiment, request origin and body, verifies Turnstile when required, and atomically acquires a persistent public-run slot. There is no unbounded queue: excess requests receive 429 with a recording-oriented message.
2. A `Run` emits its experiment definition, policy version, prompt version and budget, then creates immutable source and specification artifacts.
3. The planner is an actual inference task. Its result must parse as a strict `Plan`, with bounded specialist tasks and explicit completion criteria.
4. Graph validation rejects duplicate IDs, missing dependencies, cycles, incompatible output capabilities, unallowed specialists, excessive fan-out and plans larger than the remaining call allowance. The initial policy requires exactly one candidate producer. This makes reconciliation explicit through its dependency artifacts rather than allowing concurrent source overwrites.
5. The deterministic scheduler finds ready tasks. Independent tasks execute in a structured `TaskGroup`, under the application's model semaphore. A failing task cancels its active siblings. Dependency completion is a deterministic state transition, without another model call.
6. Each specialist receives the immutable source, specification, validated plan, and only its declared direct dependencies' output artifacts. A reviewer does not receive an independent debugger's output unless that dependency was explicitly declared.
7. A candidate creates a verification task and an `evaluation.requested` event. The backend waits for an owner-authorized, strictly validated report, or for cancellation/deadline. It never executes Python.
8. Failed, available verification can append a fresh Programmer task with the candidate and evaluation as explicit inputs. Up to two such revisions are allowed, within the same inference budget and deadline. Every revised candidate is evaluated, including the final candidate.
9. The run reports its actual conclusion: browser-reported pass, failed verification, unavailable evaluation, budget exhaustion, incomplete execution, cancellation, or explicitly test-only fixture completion.

This first policy uses model-selected initial tasks followed by deterministic verification-driven revision. Arbitrary model-directed replanning, merging competing candidate branches, and synthetic agent conversations are not implemented.

## Contracts and provenance

All model-generated plans and specialist outputs reject additional fields. Native structured outputs use a provider-compatible strict JSON schema when the selected model supports them. Otherwise the complete response must parse strictly; a malformed result can receive one bounded retry. Truncated or interrupted streams fail explicitly.

An artifact is a frozen Pydantic object with an ID, run identity, producer task, type, version, timestamp, immutable parent tuple, content, summary and validation status. Source never changes. Code revisions always receive new IDs; their ancestry is preserved. The registry rejects references to absent parents.

Schema-valid means only that the output meets the contract. It does not mean that its code is correct. Evaluation reports are separate artifacts tied to the exact candidate. Browser reports cannot change the predefined case IDs; missing, duplicate or additional cases are rejected. They remain untrusted browser assertions, not tamper-proof evidence.

Every event has protocol version 1, run ID, monotonic sequence, UTC timestamp, type and a validated type-specific payload. `docs/protocol.schema.json` exports the actual models and payload contracts. Generate it with `python scripts/export_protocol.py`.

Task creation, queues, starts, output batches, completions, failures, cancellations, plans, transfers, revisions, evaluation and budgets are all observable. A retry creates another task instance referencing the preceding failed instance. A revision creates a fresh node depending on verification. No feedback cycle is inserted into historical execution.

Events are persisted before publication. They are also retained in memory for active transport. High-frequency response text is batched by size or elapsed time. Per-run output and call limits bound storage growth during a run. Operational retention for long-lived public installations is a remaining hardening task.

## Inference and budgets

The provider protocol takes a specialist capability, scoped payload and asynchronous delta callback, returning response text, actual model identity, and provider-reported usage if supplied. It supports cancellation through normal asynchronous task cancellation and request context cleanup.

OpenRouter metadata is checked at startup before real inference is enabled. The explicitly selected model must exist and have zero pricing; requests also constrain prompt/completion prices to zero and disable provider fallbacks. There is no implicit `openrouter/free` fallback. It can be explicitly selected. Secrets remain server-side.

Public metadata discovery on December 12, 2026 identified `recursive/flint-v1.1:free` as a coding-focused, zero prompt/completion priced option. Its then-current metadata did not advertise native structured outputs, so strict parsing applies. This is a discovery result, not a benchmark or a configured production default. The model setting remains blank until real inference is intentionally configured. The saved public metadata is in `docs/model-discovery.json`; refresh it with `scripts/discover_models.py`. Availability is rechecked on startup. Sources: [OpenRouter model metadata](https://openrouter.ai/api/v1/models), [free model routing](https://openrouter.ai/openrouter/free).

Before each real upstream attempt, a SQLite `BEGIN IMMEDIATE` transaction checks both the UTC-day total and the run total, then inserts a reservation. Failed, retried and cancelled upstream attempts remain charged conservatively. No reservation is refunded. Multiple competing reservations cannot cross the configured ceiling, and restarting the application does not reset counters.

Mock calls consume the run's scheduling allowance but do not insert fictitious upstream calls or token usage. The interface displays mock calls separately from upstream calls. Unknown token usage is omitted.

Defaults: 600 upstream attempts per UTC day, 8 model attempts per run, 3 concurrent runs, 3 concurrent model calls, 3 admissions per visitor/IP per hour, one retry, and a 180-second whole-run deadline. The deployment is a single process and single primary instance. The model semaphore is process-local; scaling to multiple workers or replicas is unsupported until a distributed model-slot mechanism is added. SQLite public admission and call reservations are already persistent and transactional.

## HTTP and transport

| Endpoint | Behavior |
| --- | --- |
| `GET /api/health` | Lightweight health status |
| `GET /api/config` | Public mode and Turnstile site key; no secrets |
| `GET /api/experiments` | Versioned curated content |
| `GET /api/recordings/flagship` | Explicitly labeled engine fixture |
| `POST /api/runs` | Verified, rate-limited execution admission |
| `GET /api/runs/{id}/events` | Owner-only SSE, heartbeat and sequence resume |
| `POST /api/runs/{id}/evaluation` | Owner-only evaluation receipt |
| `POST /api/runs/{id}/cancel` | Owner-only cancellation |

Run ownership uses an opaque HttpOnly, SameSite Strict cookie; it is Secure in production. Other visitors receive 404 for owner-only resources. A browser-generated visitor ID is not trusted as the sole protection. Persistent admission limits check both peer identity and the session hash. All execution transport endpoints additionally share a persistent per-peer minute throttle, including rejected requests.

The application does not read arbitrary forwarded IP headers, and the provided server disables Uvicorn proxy-header processing. On Railway, direct-peer identity may collapse visitors onto a gateway IP. This is deliberately conservative and must be resolved through a documented trusted-proxy boundary before public release, rather than trusting visitor-supplied headers. Turnstile remains mandatory in production, including its expected hostname and `run` action.

Requests are size-limited while reading the body, including bodies without Content-Length. Strict models reject custom source fields in this curated-only initial pass. Host execution endpoints do not exist.

Native EventSource handles fragmented UTF-8, incomplete SSE frames, heartbeats and `Last-Event-ID`. The reducer rejects unknown versions, gaps and cross-run identities and ignores duplicate sequence delivery. A transient interruption reconnects; a sustained failure exposes recovery controls after 15 seconds instead of trapping the user in a permanent running state. Terminal events close the stream.

Active task ownership and scheduling are intentionally not restored after a process restart. Persistent accounting and event history survive; active work is not silently restarted or billed twice. Public admission leases expire conservatively after the maximum run window. Restart-resume UX and durable run lookup are later hardening work.

## Browser security and verification boundary

No public source, generated candidate, generated test, patch or counterexample executes on the FastAPI host. There is no subprocess, eval or exec facility in the application backend. Trusted repository-owned build commands run only in build tooling.

The interface renders model content as Svelte text. There is no model HTML, `{@html}`, Markdown-to-HTML renderer or scriptable preview. Tests inject an HTML payload and verify that it remains literal text. Responses apply CSP, no-sniff, no-referrer and restricted permissions. Production API documentation is disabled, and reserved API/assets/runtime paths cannot fall through to the SPA.

**Pyodide is not shipped or enabled in Milestone 02.** A same-origin worker is not presented as a security sandbox: it could access application storage or credentialed resources. Until an appropriately separate execution origin, restricted network policy, fresh contexts, message validation and hard termination are implemented, the frontend sends `unavailable` for every requested case. This makes runs end honestly instead of inventing successful verification. Missing runtime assets return 404.

Browser execution in Milestone 03 must isolate code from the application origin and private browser state. That small execution-only origin may be distinct while the primary app stays one Railway service. No infrastructure or DNS for it has been created.

## Visual laboratory

The application uses Svelte 5, strict TypeScript, Svelte Flow, Monaco, Lucide, CSS variables and system fonts. There is no component UI framework or commercial font dependency.

The shell is full-viewport: compact toolbar, approximately 28/46/26 source/canvas/inspector proportions and a bottom execution strip. Splitters support pointer capture, keyboard movement and reset, with fixed minimum widths. Source is read-only and immutable; revision selection, inline semantic diff, fixed acceptance cases, downloads and specification inspection are available. Monaco loads as a separate chunk and bundles its editor worker under `/assets/`.

The graph is constructed only from event-created tasks and actual transfer/dependency records. A deterministic compact hierarchical placement keeps existing positions stable. Expansion fits the viewport with restrained motion; manual pan, zoom, fit, node keyboard access, and edge inspection are provided by Svelte Flow. Reduced-motion preferences are honored. No edge animates indefinitely or implies work that did not occur.

The inspector exposes objectives, status, model identity, actual elapsed task time, reported usage, input/output artifacts, parent lineage and evaluation trust. It exposes explicit returned conclusions, not private model chain-of-thought. The bottom strip reports real event-derived counters; unknown usage and irrelevant performance measures are absent.

Replay uses the same reducer and graph as a running experiment. Pause, play, restart, event stepping, speed and scrubbing reconstruct state from the captured sequence. The available recording is captured from the genuine engine with deterministic inference and evaluation doubles. Its provenance is visibly labeled in the canvas and inspector. Test-double receipts are not computational verification and are not a captured LLM execution. No inference runs on page load.

## Native local and Railway operation

Install the locked Python dependencies, then run `python scripts/build.py` and `python scripts/serve.py`. The build script installs locked frontend packages, checks TypeScript/Svelte and compiles Vite. The server runs Python only and serves the built SPA, assets, API and SSE on one origin. No local Docker service is required.

For independent development, run Uvicorn on port 8000 and Vite on port 5173; Vite proxies `/api`. Frontend requests always use relative paths. Production uses the exact configured origin, while development also accepts the actual same-origin server address.

Railway configuration selects its native Railpack Python provider, adds Node 22 for frontend compilation and Python 3.13, installs the root requirements file and executes the same build/serve scripts. It keeps one primary service. [Railpack package configuration](https://railpack.com/config/file) supports the two language tools; [Railway build configuration](https://docs.railway.com/builds/build-configuration) supplies the build command. No native Railway build or deployment has been invoked locally or remotely.

Future deployment must set production environment variables, mount the persistent volume at `/data` with writable SQLite permissions, set `DATABASE_PATH=/data/refract.sqlite`, and configure the custom domain through Railway when authorized. `PORT` is honored. Production binds `0.0.0.0`; local operation defaults to loopback. Startup refuses insecure development bypasses or missing required production credentials/configuration. Shutdown cancels active work and closes inference clients. Platform runtime user/volume permissions must be verified during the later Railway deployment pass.

## Remaining milestones

- **03:** isolated Pyodide execution, computational evaluation harness, genuine OpenRouter runs and recording capture; no credentials requested during this foundation pass.
- **04:** optimization, synthesis and adversarial review content using this same engine; real benchmarks and verified counterexamples.
- **05:** trusted gateway identity, resource/retention review, deployment-environment validation, volume permissions and final public security testing. Turnstile, quotas, strict production configuration, native build configuration and startup model eligibility already have foundations and deterministic tests.
- **06:** broader final product refinement after real runtime outputs, long experiments and new categories are available. Four requested desktop sizes have already been rendered and inspected for this pass.

There is no public deployment, DNS change, paid inference fallback, live-model claim, or invented benchmark in this implementation.
