# Specialist handoffs

The previous planner policy allowed exactly one source producer. The restored refactoring workflow requires four sequential specialist tasks after the lead programmer:

1. Syntax Fixer: a complete source revision, blue.
2. Performance Optimizer: the next source revision, orange.
3. Test Generator: concrete JSON test cases, green.
4. Docstring Writer: the documented source revision, pink.

The validator requires the four roles, artifact types and direct dependencies in that order. Multiple code-producing tasks must form one dependency chain; independent writers cannot compete for the final source. Each task receives an explicit current source resolved through artifact ancestry, including the non-code test-suite handoff. The final candidate is the latest revision, rather than the first source artifact.

Generated cases have a structured output schema and execute in the browser using the same language adapter as the fixed suite. Case identities are namespaced and the predefined cases cannot be replaced. Fixed failures can trigger the existing bounded repair loop. Additional generated failures are recorded and displayed; they cannot weaken or replace the predefined suite.

Source annotations carry line ownership through additions and deletions in successive revisions. Later comments do not repaint surviving optimized or formatted lines. Revision history identifies each producing agent, and View tests opens the generated case artifact separately. Earlier recordings remain under archives/history.

Validation: focused graph-policy tests, a line-attribution regression check, frontend type checking/build, and playback/graph/test-view checks across all ten recaptured real runs.
