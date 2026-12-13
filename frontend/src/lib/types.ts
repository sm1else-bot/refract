export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
export interface Experiment {
  id: string; version: string; title: string; description: string; difficulty: string;
  category: string; language: string; source: string; specification: string;
  entrypoint: string; execution_limits: Record<string, number>;
  requirements: string[]; evaluation_cases: {id: string; label: string; args: Json[]; expected: Json}[];
}
export interface Artifact {
  id: string; run_id: string; producing_task_id: string; type: string; schema_version: number;
  parents: string[]; created_at: string; content: string; summary: string; validation_status: string;
}
export interface Task {
  id: string; role: string; objective: string; dependencies: string[];
  status: string; output: string; elapsed_ms?: number; model?: string; usage?: Record<string, number> | null;
  error?: string; error_detail?: string; mock?: boolean; depth: number; lane: number;
}
export interface EvaluationReport {
  artifact_id: string; environment: 'isolated_browser' | 'deterministic_test';
  cases: {id: string; status: string; detail: string}[];
}
export interface LabEvent {
  schema_version: 1; run_id: string; sequence: number; timestamp: string; type: string;
  payload: Record<string, unknown>;
}
export interface Recording { schema_version: 1; kind: string; title: string; description: string; events: LabEvent[] }
export interface Link { id: string; source: string; target: string; kind: 'dependency' | 'artifact' | 'verification' | 'revision'; artifact_id?: string }
export interface LabState {
  runId: string; sequence: number; experiment: Experiment | null; tasks: Record<string, Task>;
  artifacts: Record<string, Artifact>; edges: Link[]; evaluations: Record<string, EvaluationReport>;
  status: string; outcome: string; error: string; calls: number; attempts: number; limit: number;
  mock: boolean; started: string; timestamp: string;
}
