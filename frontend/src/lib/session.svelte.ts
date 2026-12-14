import { emptyState, reconstruct, reduceEvent, revisions, readable } from './state';
import { evaluate } from './evaluate';
import { api, connect } from './stream';
import type { Experiment, LabEvent, LabState, Recording } from './types';

export const SESSION = Symbol('refract-execution');

/** One owner for execution, transport and replay. Views only select presentations. */
export class ExecutionSession {
  lab: LabState = $state.raw(emptyState());
  recording: Recording | null = $state.raw(null);
  experiments: Experiment[] = $state.raw([]);
  archives: { id: string; title: string; language: string; passed: number; checks: number }[] =
    $state.raw([]);
  archiveId = $state('');
  switching = $state(false);
  private selectionVersion = 0;
  async loadArchive(id: string) {
    const version = ++this.selectionVersion;
    this.stopStream?.();
    this.playing = false;
    this.activeRunId = '';
    this.selectedExperiment = id;
    this.switching = true;
    this.error = '';
    try {
      const recording = await api<Recording>(`/api/recordings/archive/${id}`);
      if (version !== this.selectionVersion) return;
      this.recording = recording;
      this.archiveId = id;
      this.mode = 'recorded';
      this.sourceSelection = 'latest';
      this.seek(1);
    } catch (error) {
      if (version === this.selectionVersion) this.error = 'Could not load program.';
    } finally {
      if (version === this.selectionVersion) this.switching = false;
    }
  }
  config = $state<{
    mode: string;
    evaluation_enabled: boolean;
    turnstile_site_key: string;
    provider?: string;
    model?: string | null;
  }>({
    mode: 'loading',
    evaluation_enabled: false,
    turnstile_site_key: '',
  });
  mode = $state<'recorded' | 'live'>('recorded');
  playing = $state(false);
  cursor = $state(0);
  speed = $state(1);
  error = $state('');
  connection = $state('');
  loading = $state(true);
  starting = $state(false);
  activeRunId = $state('');
  sourceSelection = $state('latest');
  events: LabEvent[] = $state.raw([]);
  turnstileToken = '';
  onTokenConsumed?: () => void;
  private stopStream?: () => void;
  private timer?: ReturnType<typeof setTimeout>;
  private initialized = false;
  private cancelRequested = false;

  selectedExperiment = $state('');
  selectExperiment(id: string) {
    if (this.isRunning) return;
    if (this.archives.some((a) => a.id === id)) {
      void this.loadArchive(id);
      return;
    }
    this.selectedExperiment = id;
    this.lab = emptyState();
    this.events = [];
    this.activeRunId = '';
    this.sourceSelection = 'original';
    this.mode = 'live';
  }
  get experiment() {
    if (this.switching) return this.experiments.find((e) => e.id === this.selectedExperiment);
    return (
      this.lab.experiment ??
      this.experiments.find((e) => e.id === this.selectedExperiment) ??
      this.experiments[0]
    );
  }
  get original() {
    return Object.values(this.lab.artifacts).find((a) => a.type === 'original_source');
  }
  get originalSource() {
    return this.original?.content ?? this.experiment?.source ?? '';
  }
  get allRevisions() {
    return revisions(this.lab);
  }
  get revision() {
    return this.sourceSelection === 'latest'
      ? this.allRevisions.at(-1)
      : this.allRevisions.find((a) => a.id === this.sourceSelection);
  }
  get selectedTest() {
    return this.sourceSelection.startsWith('test:')
      ? this.lab.artifacts[this.sourceSelection.slice(5)]
      : undefined;
  }
  get source() {
    if (this.selectedTest) {
      try {
        return JSON.stringify(JSON.parse(this.selectedTest.content), null, 2);
      } catch {
        return this.selectedTest.content;
      }
    }
    return this.revision?.content ?? this.originalSource;
  }
  get isRunning() {
    return (
      this.starting ||
      (this.mode === 'live' &&
        !!this.activeRunId &&
        (!this.lab.runId || this.lab.runId === this.activeRunId) &&
        ['ready', 'running'].includes(this.lab.status) &&
        !['invalid_stream', 'stream_unavailable'].includes(this.connection))
    );
  }
  get hasTokens() {
    return Object.values(this.lab.tasks).some((t) => t.usage?.total_tokens !== undefined);
  }
  get tokens() {
    return Object.values(this.lab.tasks).reduce((n, t) => n + (t.usage?.total_tokens ?? 0), 0);
  }
  get isFixtureRecording() {
    return this.recording?.kind === 'deterministic_fixture';
  }
  get statusLabel() {
    if (this.loading || this.switching) return 'Loading';
    if (this.playing || this.isRunning) return 'Running';
    if (this.lab.status === 'failed') return 'Failed';
    if (this.lab.status === 'cancelled') return 'Stopped';
    if (
      this.lab.status === 'completed' ||
      (this.recording && this.cursor >= this.recording.events.length)
    )
      return 'Complete';
    return this.cursor <= 1 ? 'Ready' : 'Paused';
  }
  run() {
    if (this.loading || this.switching || this.playing || this.isRunning) return;
    this.sourceSelection = 'latest';
    if (this.mode === 'recorded' || this.config.mode === 'archive') {
      if (!this.recording) return;
      if (this.cursor >= this.recording.events.length || this.cursor <= 1) this.seek(1);
      this.playing = true;
    } else void this.runLive();
  }

  constructor() {
    $effect(() => {
      if (this.timer) clearTimeout(this.timer);
      if (this.playing && this.recording && this.cursor < this.recording.events.length) {
        const event = this.recording.events[this.cursor];
        const previous = this.recording.events[Math.max(0, this.cursor - 1)];
        const delay =
          Math.min(
            1200,
            Math.max(60, Date.parse(event.timestamp) - Date.parse(previous.timestamp)),
          ) / this.speed;
        this.timer = setTimeout(() => this.seek(this.cursor + 1), delay);
      } else if (this.playing && this.recording && this.cursor >= this.recording.events.length)
        this.playing = false;
      return () => {
        if (this.timer) clearTimeout(this.timer);
      };
    });
  }

  async initialize(end = false) {
    if (this.initialized) return;
    this.initialized = true;
    try {
      const [experiments, recording, config] = await Promise.all([
        api<Experiment[]>('/api/experiments'),
        api<Recording>('/api/recordings/flagship').catch(() => null),
        api<typeof this.config>('/api/config'),
      ]);
      this.experiments = experiments;
      this.recording = recording;
      this.config = config;
      this.archives = await api<typeof this.archives>('/api/recordings');
      if (this.archives.length) {
        this.experiments = experiments.filter((e) => this.archives.some((a) => a.id === e.id));
        await this.loadArchive(
          this.archives.find((a) => a.id === 'weighted-routing')?.id ?? this.archives[0].id,
        );
        if (end) this.seek(this.recording?.events.length ?? 0);
        return;
      }
      this.seek(end ? (recording?.events.length ?? 0) : 0);
      if (end) this.sourceSelection = 'original';
      if (config.mode === 'live' && !end) {
        this.mode = 'live';
        this.lab = { ...emptyState(), mock: false };
      } else if (config.mode === 'live' && !recording) this.lab = { ...this.lab, mock: false };
    } catch (error) {
      this.error = error instanceof Error ? error.message : 'Could not load program.';
    } finally {
      this.loading = false;
    }
  }
  seek(value: number) {
    if (!this.recording || this.mode !== 'recorded') return;
    this.cursor = Math.max(0, Math.min(value, this.recording.events.length));
    this.events = this.recording.events.slice(0, this.cursor);
    this.lab = reconstruct(this.recording.events, this.cursor);
  }
  resetRecording() {
    if (!this.recording || this.isRunning) return;
    this.stopStream?.();
    this.activeRunId = '';
    this.mode = 'recorded';
    this.playing = false;
    this.connection = '';
    this.error = '';
    this.sourceSelection = 'latest';
    this.seek(this.recording.events.length);
  }
  restart() {
    if (this.isRunning) return;
    this.mode = 'recorded';
    this.playing = false;
    this.sourceSelection = 'latest';
    this.seek(1);
  }
  resetSource() {
    this.sourceSelection = 'original';
  }
  play() {
    if (!this.recording || this.isRunning) return;
    if (this.mode !== 'recorded') {
      this.mode = 'recorded';
      this.seek(0);
    }
    if (this.cursor >= this.recording.events.length) this.seek(0);
    this.playing = !this.playing;
  }
  step() {
    if (this.isRunning) return;
    this.mode = 'recorded';
    this.playing = false;
    const next = this.recording?.events.findIndex(
      (e, i) =>
        i >= this.cursor &&
        [
          'task.created',
          'task.completed',
          'task.failed',
          'evaluation.completed',
          'run.completed',
        ].includes(e.type),
    );
    if (next !== undefined && next >= 0) this.seek(next + 1);
  }
  async runLive() {
    if (this.config.mode === 'archive') {
      this.run();
      return;
    }
    if (this.starting || this.isRunning || !this.experiment) return;
    this.cancelRequested = false;
    this.starting = true;
    this.error = '';
    this.playing = false;
    try {
      const result = await api<{ run_id: string }>('/api/runs', {
        experiment_id: this.experiment.id,
        turnstile_token: this.turnstileToken,
      });
      this.stopStream?.();
      this.activeRunId = result.run_id;
      this.connection = 'connecting';
      this.mode = 'live';
      this.lab = emptyState();
      this.events = [];
      this.sourceSelection = 'latest';
      this.stopStream = connect(
        result.run_id,
        (event) => {
          if (event.sequence <= this.lab.sequence) return;
          this.lab = reduceEvent(this.lab, event);
          this.events = [...this.events, event];
          if (event.type === 'evaluation.requested') {
            void evaluate(String(event.payload.source), {
              ...this.lab.experiment!,
              evaluation_cases: event.payload.cases as Experiment['evaluation_cases'],
            })
              .then((cases) =>
                api(`/api/runs/${result.run_id}/evaluation`, {
                  artifact_id: event.payload.artifact_id,
                  environment: 'isolated_browser',
                  cases,
                }),
              )
              .catch((e) => (this.error = String(e.message)));
          }
        },
        (status) => {
          this.connection = status;
          if (status === 'invalid_stream') this.error = 'Could not continue. Try Run again.';
          if (status === 'stream_unavailable') this.error = 'Connection lost. Try Run again.';
        },
      );
      this.turnstileToken = '';
      this.onTokenConsumed?.();
      if (this.cancelRequested) await api(`/api/runs/${result.run_id}/cancel`, {});
    } catch (error) {
      this.error = error instanceof Error ? error.message : 'Could not start.';
    } finally {
      this.starting = false;
    }
  }
  async cancel() {
    if (this.starting) {
      this.cancelRequested = true;
      return;
    }
    try {
      await api(`/api/runs/${this.activeRunId}/cancel`, {});
    } catch (error) {
      this.error = String(error);
    }
  }
  dispose() {
    this.stopStream?.();
    if (this.timer) clearTimeout(this.timer);
  }
}
