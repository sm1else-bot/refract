"""Reproducible inputs for the ten-run public archive."""
import json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
items=[]
def add(id,language,title,description,source,spec,cases,category='debugging'):
    requirements=spec.split('\n')
    e=dict(id=id,version='1',workflow='refactor',category=category,title=title,description=description,difficulty='Intermediate',language=language,source=source.strip()+'\n',specification='\n'.join(requirements)+'\nReturn the complete corrected source, no Markdown fences. Preserve the solve entrypoint. Use only the standard library. Add concise useful documentation. '+('SQL receives an in-memory records(data TEXT) table; every row is a JSON object. Return one SQLite SELECT query; its result rows are compared as arrays.' if language=='sql' else 'Expose solve as a global function (no module exports). Inputs and outputs are JSON-compatible.'),requirements=requirements,expected_behavior=spec,public_examples=[],evaluation_cases=[dict(id=f'case-{i+1}',label=label,args=args,expected=expected) for i,(label,args,expected) in enumerate(cases)],entrypoint='solve',execution_limits=dict(timeout_ms=5000,max_output_chars=10000),allowed_capabilities=['syntax_fixer','optimizer','test_engineer','documentarian','programmer'],max_inference_budget=8,expected_artifact_types=['analysis','code_revision','test_suite','final_explanation','evaluation_result'])
    e['public_examples']=e['evaluation_cases'][:1]
    (ROOT/'experiments'/f'archive-{id}.v1.json').write_text(json.dumps(e,indent=2)+'\n',encoding='utf-8')
    items.append(dict(id=id,language=language,title=title,description=description))
add('invoice-reconciliation','python','Reconcile invoice payments','Currency conversion, partial payments and deterministic customer totals.', '''
def solve(invoices, payments):
    paid = {p['invoice']: float(p['amount']) for p in payments}
    totals = {}
    for inv in invoices:
        due = float(inv['amount']) - paid.get(inv['id'], 0)
        totals[inv['customer']] = due
    return [[name, round(amount * 100)] for name, amount in totals.items()]
''','Convert decimal currency strings to integer cents exactly, without binary floating-point drift.\nSum all payments by invoice ID; ignore payments for unknown invoices.\nSum outstanding amounts per customer, clamping overpaid invoices to zero.\nReturn only customers with positive balances, sorted by customer name; preserve all inputs.',[
('Partial payments',[[{'id':'a','customer':'Ada','amount':'10.00'}],[{'invoice':'a','amount':'2.50'},{'invoice':'a','amount':'3.00'}]],[['Ada',450]]),
('Customer consolidation',[[{'id':'a','customer':'Zoe','amount':'5.00'},{'id':'b','customer':'Ada','amount':'1.20'},{'id':'c','customer':'Zoe','amount':'3.00'}],[]],[['Ada',120],['Zoe',800]]),
('Overpaid invoice',[[{'id':'a','customer':'Ada','amount':'2.00'}],[{'invoice':'a','amount':'3.00'}]],[]),
('Decimal cents',[[{'id':'a','customer':'Ada','amount':'0.30'}],[{'invoice':'a','amount':'0.10'}]],[['Ada',20]]),('Empty ledger',[[],[]],[]),
('Unknown payment',[[{'id':'a','customer':'Ada','amount':'1.00'}],[{'invoice':'x','amount':'9.00'}]],[['Ada',100]])])
add('weighted-routing','python','Route a delivery network','Weighted directed graphs, cheaper detours and unreachable destinations.', '''
def solve(edges, start, target):
    graph = {}
    for a, b, cost in edges:
        graph.setdefault(a, []).append((b, cost))
    queue = [(start, 0)]
    seen = set()
    while queue:
        node, cost = queue.pop(0)
        if node == target:
            return cost
        if node in seen:
            continue
        seen.add(node)
        for nxt, weight in graph.get(node, []):
            queue.append((nxt, cost + weight))
    return -1
''','Find the minimum total cost from start to target in a directed graph with nonnegative weights.\nUse an efficient priority-queue shortest-path algorithm, not breadth-first traversal.\nReturn -1 if unreachable and 0 when start equals target; handle cycles, zero weights and parallel edges.',[
('Cheaper detour',[[['a','c',20],['a','b',2],['b','c',3]],'a','c'],5),('Unreachable',[[['a','b',1]],'b','a'],-1),('Same node',[[],'a','a'],0),('Zero-cost cycle',[[['a','b',0],['b','a',0],['b','c',4]],'a','c'],4),('Parallel edges',[[['a','b',8],['a','b',2],['b','c',1]],'a','c'],3),('Disconnected graph',[[],'x','y'],-1)])
add('calendar-availability','javascript','Find bookable calendar gaps','Interval clipping, overlapping meetings and minimum slot lengths.', '''
function solve(window, meetings, minimum) {
  meetings.sort((a, b) => a[0] - b[0]);
  const gaps = [];
  let cursor = window[0];
  for (const [start, end] of meetings) {
    if (start - cursor > minimum) gaps.push([cursor, start]);
    cursor = end;
  }
  if (window[1] - cursor > minimum) gaps.push([cursor, window[1]]);
  return gaps;
}
''','Return all maximal free intervals within the half-open working window [start,end).\nClip meetings to the working window and merge overlaps and touching meetings. Ignore zero-length meetings.\nInclude gaps whose length equals minimum; preserve the meeting array and return gaps chronologically.',[
('Exact slot length',[[0,60],[[20,40]],20],[[0,20],[40,60]]),('Nested meetings',[[0,100],[[10,80],[20,30]],10],[[0,10],[80,100]]),('Outside working hours',[[10,50],[[-10,15],[45,70]],5],[[15,45]]),('No meetings',[[0,30],[],10],[[0,30]]),('Fully booked',[[0,30],[[0,30]],1],[]),('Unsorted overlaps',[[0,60],[[30,50],[10,35]],5],[[0,10],[50,60]]),('Zero-length meeting',[[0,20],[[10,10]],5],[[0,20]])])
add('lru-cache','javascript','Repair an LRU cache','Cache recency, replacement and falsey values under an operation stream.', '''
function solve(capacity, operations) {
  const cache = new Map();
  const output = [];
  for (const [operation, key, value] of operations) {
    if (operation === 'put') {
      cache.set(key, value);
      if (cache.size > capacity) cache.delete(cache.keys().next().value);
    } else {
      output.push(cache.get(key) || -1);
    }
  }
  return output;
}
''','Process ["put",key,value] and ["get",key] operations with an O(1) least-recently-used cache.\nBoth get hits and writes refresh recency. Evict the least recently used key on overflow.\nReturn values for get operations only; missing keys return -1. Preserve stored false, zero and empty strings. A zero-capacity cache stores nothing.',[
('Reads refresh recency',[2,[['put','a',1],['put','b',2],['get','a'],['put','c',3],['get','b'],['get','a']]],[1,-1,1]),('Falsey values',[3,[['put','a',0],['put','b',False],['put','c',''],['get','a'],['get','b'],['get','c']]],[0,False,'']),('Overwrite refreshes',[2,[['put','a',1],['put','b',2],['put','a',9],['put','c',3],['get','a'],['get','b']]],[9,-1]),('Zero capacity',[0,[['put','a',1],['get','a']]],[-1]),('No operations',[2,[]],[]),('Cache miss',[1,[['get','absent']]],[-1])], 'optimization')
add('build-order','typescript','Order a build graph','Dependency resolution, stable ordering and cycle detection.', '''
type Dependencies = Record<string, string[]>;
function solve(dependencies: Dependencies): string[] | null {
  const order: string[] = [];
  for (const name of Object.keys(dependencies)) {
    for (const dependency of dependencies[name]) {
      if (!order.includes(dependency)) order.push(dependency);
    }
    if (!order.includes(name)) order.push(name);
  }
  return order;
}
''','Return a topological order of build targets and their dependencies, including referenced leaf targets absent as keys.\nWhen several targets are ready, choose the lexicographically smallest target at each step (Kahn ordering).\nReturn null for any cycle, including self-dependencies. Deduplicate repeated edges; do not mutate input. Use explicit TypeScript types.',[
('Transitive chain',[{'app':['lib'],'lib':['core'],'core':[]}],['core','lib','app']),('Stable ready queue',[{'z':[],'a':[],'m':[]}],['a','m','z']),('Cycle',[{'a':['b'],'b':['a']}],None),('Referenced leaf',[{'app':['util']}],['util','app']),('Duplicate edges',[{'b':['a','a'],'a':[]}],['a','b']),('Empty build',[{}],[]),('Self dependency',[{'a':['a']}],None)])
add('cart-pricing','typescript','Price a shopping basket','Integer money, repeated SKUs and correctly rounded discounts.', '''
type Line = { sku: string; quantity: number; unitCents: number };
function solve(lines: Line[], discounts: Record<string, number>): [string, number][] {
  const totals: Record<string, number> = {};
  for (const line of lines) {
    totals[line.sku] = line.unitCents * line.quantity * (1 - (discounts[line.sku] || 0) / 100);
  }
  return Object.entries(totals) as [string, number][];
}
''','Group basket lines by SKU and sum their integer-cent subtotals before applying discounts.\nDiscounts are integer percentages in [0,100], keyed by SKU; absent means zero. Round half cents upward once per SKU.\nIgnore zero-quantity lines; return [sku,totalCents] pairs sorted by SKU. Include fully discounted positive-quantity SKUs as zero. Use explicit TypeScript types.',[
('Repeated SKU',[[{'sku':'a','quantity':2,'unitCents':100},{'sku':'a','quantity':1,'unitCents':50}],{}],[['a',250]]),('Half-cent rounding',[[{'sku':'a','quantity':1,'unitCents':101}],{'a':50}],[['a',51]]),('Round after grouping',[[{'sku':'a','quantity':1,'unitCents':1},{'sku':'a','quantity':1,'unitCents':1}],{'a':50}],[['a',1]]),('Sorted products',[[{'sku':'z','quantity':1,'unitCents':10},{'sku':'a','quantity':1,'unitCents':20}],{}],[['a',20],['z',10]]),('Zero quantity',[[{'sku':'a','quantity':0,'unitCents':500}],{}],[]),('Full discount',[[{'sku':'a','quantity':1,'unitCents':100}],{'a':100}],[['a',0]]),('Empty basket',[[],{}],[])])
add('inventory-ledger','sql','Aggregate warehouse inventory','Signed stock movements, SKU consolidation and low-stock filtering.', '''
SELECT json_extract(data, '$.sku') AS sku,
       MAX(json_extract(data, '$.delta')) AS quantity
FROM records
GROUP BY sku;
''','Each records.data row contains {"sku":string,"delta":integer}; deltas are signed inventory movements.\nReturn [sku,quantity] rows using the SUM of all movements, including negative balances.\nExclude SKUs with a final balance of zero and sort by SKU ascending. Use one SQLite query.',[
('Signed movements',[[{'sku':'a','delta':10},{'sku':'a','delta':-3},{'sku':'b','delta':2}]],[['a',7],['b',2]]),('Zero balance',[[{'sku':'a','delta':5},{'sku':'a','delta':-5}]],[]),('Negative balance',[[{'sku':'x','delta':-2},{'sku':'x','delta':1}]],[['x',-1]]),('Sorted warehouse',[[{'sku':'z','delta':1},{'sku':'a','delta':3}]],[['a',3],['z',1]]),('Empty ledger',[[]],[]),('Repeated movement',[[{'sku':'a','delta':2},{'sku':'a','delta':2}]],[['a',4]])])
add('daily-revenue','sql','Calculate cumulative revenue','Daily aggregation followed by a running-total window.', '''
SELECT json_extract(data, '$.day') AS day,
       json_extract(data, '$.cents') AS revenue,
       SUM(json_extract(data, '$.cents')) OVER () AS cumulative
FROM records
ORDER BY day;
''','Each records.data row contains {"day":"YYYY-MM-DD","cents":integer}, including negative refunds.\nFirst group all transactions by day and sum their cents.\nReturn [day,dailyCents,cumulativeCents] rows ordered by day ascending, with a running total through that day. Keep days with zero net revenue.',[
('Daily aggregation',[[{'day':'2026-01-01','cents':100},{'day':'2026-01-01','cents':50},{'day':'2026-01-02','cents':30}]],[['2026-01-01',150,150],['2026-01-02',30,180]]),('Unsorted days',[[{'day':'2026-01-03','cents':9},{'day':'2026-01-01','cents':5}]],[['2026-01-01',5,5],['2026-01-03',9,14]]),('Refunds',[[{'day':'2026-01-01','cents':100},{'day':'2026-01-02','cents':-40}]],[['2026-01-01',100,100],['2026-01-02',-40,60]]),('Zero day',[[{'day':'2026-01-01','cents':10},{'day':'2026-01-01','cents':-10}]],[['2026-01-01',0,0]]),('Empty revenue',[[]],[]),('Single transaction',[[{'day':'2026-06-01','cents':7}]],[['2026-06-01',7,7]])])
add('command-tokenizer','lua','Tokenize a command line','Quoted arguments, escapes and malformed input.', r'''
function solve(command)
    local tokens = {}
    for word in string.gmatch(command, "%S+") do
        table.insert(tokens, word)
    end
    return tokens
end
''','Tokenize a command string into an ordered array of argument strings. Whitespace separates tokens outside quotes.\nSingle and double quotes group text and are removed; adjacent quoted/unquoted fragments form one token. Preserve explicitly empty quoted arguments.\nA backslash escapes the next character everywhere except within single quotes. Return the string ERROR for unmatched quotes or a trailing escape.',[
('Quoted spaces',['copy "my file.txt" dest'],['copy','my file.txt','dest']),('Empty argument',["run '' x"],['run','','x']),('Escaped space',[r'open my\ file'],['open','my file']),('Adjacent fragments',['pre"mid dle"post'],['premid dlepost']),('Unmatched quote',['run "broken'],'ERROR'),('Single-quote literal',["echo 'a\b'"],['echo','a\b']),('Whitespace only',[' \t '],[]),('Trailing escape',['run x\\'],'ERROR')])
add('island-survey','lua','Survey an island map','Flood fill, disconnected components and diagonal boundaries.', '''
function solve(grid)
    local largest = 0
    for row = 1, #grid do
        local count = 0
        for col = 1, #grid[row] do
            if grid[row][col] == 1 then count = count + 1 end
        end
        if count > largest then largest = count end
    end
    return largest
end
''','Return the area of the largest four-directionally connected island in a rectangular binary grid.\nDiagonal cells are not connected. Return zero for an empty grid or water-only map.\nPreserve the input grid and use an iterative flood fill to avoid recursion depth limits.',[
('Vertical island',[[[1,0],[1,0],[1,0]]],3),('Diagonal separation',[[[1,0],[0,1]]],1),('Multiple islands',[[[1,1,0,1],[0,1,0,1],[0,0,0,1]]],3),('All land',[[[1,1,1],[1,1,1]]],6),('Water only',[[[0,0],[0,0]]],0),('Empty map',[[]],0),('One cell',[[[1]]],1)])
(ROOT/'archives').mkdir(exist_ok=True)
(ROOT/'archives/catalog.json').write_text(json.dumps(items,indent=2)+'\n')
print(f'Prepared {len(items)} programs in {len(set(i["language"] for i in items))} languages')
