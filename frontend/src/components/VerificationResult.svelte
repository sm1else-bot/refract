<script lang="ts">
  import { Check, X, Minus } from '@lucide/svelte';
  import type { EvaluationReport, Experiment } from '../lib/types';
  let {
    report,
    experiment,
    labels = {},
  }: {
    report: EvaluationReport;
    experiment?: Experiment;
    labels?: Record<string, string>;
  } = $props();
  let passed = $derived(report.cases.filter((c) => c.status === 'passed').length);
  let unavailable = $derived(report.cases.every((c) => c.status === 'unavailable'));
</script>

<div class="p-evaluation" data-evaluation-environment={report.environment}>
  <div class="p-evaluation-heading">
    <strong>
      {unavailable ? 'Checks unavailable' : `${passed} / ${report.cases.length} checks passed`}
    </strong>
  </div>
  <div class="p-case-list">
    {#each report.cases as c}{@const test = experiment?.evaluation_cases.find((v) => v.id === c.id)}
      <details class="p-case">
        <summary>
          <span
            class:case-unavailable={c.status === 'unavailable'}
            class:case-bad={!['passed', 'unavailable'].includes(c.status)}
          >
            {#if c.status === 'passed'}<Check
                size={12}
              />{:else if c.status === 'unavailable'}<Minus size={12} />{:else}<X size={12} />{/if}
          </span><span>
            {labels[c.id] ?? experiment?.evaluation_cases.find((v) => v.id === c.id)?.label ?? c.id}
          </span>{#if c.status !== 'passed'}<small>{c.status.replaceAll('_', ' ')}</small>{/if}
        </summary>
        {#if c.detail}<p>{c.detail}</p>{/if}
        {#if test}<div class="p-case-values">
            <span>Input <code>{JSON.stringify(test.args)}</code></span><span>
              Expected <code>{JSON.stringify(test.expected)}</code>
            </span>
          </div>{/if}
      </details>{/each}
  </div>
</div>
