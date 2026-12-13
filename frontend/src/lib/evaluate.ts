import type { EvaluationReport, Experiment } from './types';
// Opaque-origin iframe owns a disposable worker. It has no app cookies or API access.
export function evaluate(source: string, experiment: Experiment): Promise<EvaluationReport['cases']> {
  return new Promise(resolve => {
    const frame = document.createElement('iframe');
    frame.hidden = true;
    frame.sandbox.add('allow-scripts');
    frame.src = '/execution/frame.html';
    const channel = new MessageChannel();
    let timer: ReturnType<typeof setTimeout>;
    const finish = (cases: EvaluationReport['cases']) => {
      clearTimeout(timer); channel.port1.close(); frame.remove(); resolve(cases);
    };
    const fail = (status: string, detail: string) => finish(experiment.evaluation_cases.map(c => ({id:c.id,status,detail})));
    timer = setTimeout(() => fail('unavailable','Python runtime did not load within 45 seconds.'),45000);
    channel.port1.onmessage = ({data}) => {
      if(data.type === 'ready') {
        clearTimeout(timer);
        timer = setTimeout(() => fail('timeout','Execution exceeded the time limit; worker terminated.'),experiment.execution_limits.timeout_ms ?? 5000);
        channel.port1.postMessage({type:'evaluate',language:experiment.language,source,entrypoint:experiment.entrypoint,cases:experiment.evaluation_cases});
      } else if(data.type === 'result') finish(data.cases);
      else if(data.type === 'error') fail('unavailable',data.detail);
    };
    frame.onload = () => frame.contentWindow?.postMessage({type:'initialize',base:location.origin,language:experiment.language},'*',[channel.port2]);
    document.body.append(frame);
  });
}
