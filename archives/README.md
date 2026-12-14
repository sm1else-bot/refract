# Recorded programs

10 programs · 5 languages · Codestral through Lava.

Lead Programmer → Syntax Fixer → Performance Optimizer → Test Generator → Docstring Writer → verification. Each source-producing specialist consumes the previous revision. Generated cases execute alongside the fixed suite.

[Previous recordings](history/single-producer-v1/) are preserved in history.

| Program | Language | Original | Fixed suite | Generated suite | Calls | Revisions |
|---|---|---:|---:|---:|---:|---:|
| [Reconcile invoice payments](invoice-reconciliation/) | python | 3/6 | 6/6 | 5/5 | 5 | 3 |
| [Route a delivery network](weighted-routing/) | python | 4/6 | 6/6 | 6/6 | 5 | 3 |
| [Find bookable calendar gaps](calendar-availability/) | javascript | 4/7 | 7/7 | 5/5 | 5 | 3 |
| [Repair an LRU cache](lru-cache/) | javascript | 3/6 | 5/6 | 1/5 | 7 | 5 |
| [Order a build graph](build-order/) | typescript | 3/7 | 7/7 | 5/5 | 5 | 3 |
| [Price a shopping basket](cart-pricing/) | typescript | 2/7 | 7/7 | 5/5 | 6 | 4 |
| [Aggregate warehouse inventory](inventory-ledger/) | sql | 2/6 | 6/6 | 6/6 | 5 | 3 |
| [Calculate cumulative revenue](daily-revenue/) | sql | 2/6 | 6/6 | 0/5 | 5 | 3 |
| [Tokenize a command line](command-tokenizer/) | lua | 1/8 | 7/8 | 4/5 | 7 | 5 |
| [Survey an island map](island-survey/) | lua | 5/7 | 7/7 | 7/7 | 5 | 3 |

Total: 55 model calls · 158,111 tokens · 1635 events.

[Download the complete archive](refract-recordings.zip). Event recordings include every emitted output batch, task, artifact transfer, revision and evaluation result.

Playback is available in the application’s program selector. Source, artifacts, acceptance cases and receipts are also readable directly in each program directory.
