# Context, Memory, Evaluations, Gates, and Observability

*(Moved verbatim from `AGENTS.md` — load on demand when working on context assembly, memory, evals, CI gates, or tracing.)*

## 8. Context and skills

Large system prompts go stale and displace useful context. Use progressive disclosure:
1. **Discovery**: read only skill name and short description.
2. **Activation**: load the main `SKILL.md` when the task matches.
3. **Execution**: load scripts and references only when needed.

Skill metadata must say precisely when the skill applies; instructions define process, constraints, validation steps, and stopping conditions.

Keep a concise repository map instead of a manual:

```markdown
# Repository map
- API: `src/api/`
- Domain rules: `src/domain/`
- Tool adapters: `src/tools/`
- Agent workflows: `src/agents/`
- Evals: `evals/`
- Commands: `docs/development.md`

Before editing, locate the nearest tests and read the relevant domain rule.
```

## 9. Agent memory

Do not put all memory in one vector store.

| Type | Example | Storage | Retrieval |
| --- | --- | --- | --- |
| Session state | current goal, tool results | runtime/session store | exact read |
| Structured facts | order, date, subscription | SQL/transactional DB | key-based query |
| Semantic understanding | stable preferences, patterns | vector store/memory bank | similarity search |
| Raw artifacts | audio, video, files | object storage | explicit reference |

Writing rules:
- Write confirmed facts immediately.
- Create semantic memories only from sufficiently strong signals.
- Run semantic extraction outside the latency-critical path.
- Do not treat raw media as memory automatically.
- Store source, time, owner, confidence, and deletion policy.
- Let users inspect, correct, and delete memories.

Lifecycle:
- **Start**: load exact facts from SQL, retrieve relevant semantic memories, build bounded context.
- **During**: write confirmed facts synchronously; queue semantic extraction asynchronously.
- **End**: extract durable understanding; deduplicate/merge/expire; save provenance and confidence.


## 10. Evaluation strategy

Evaluate **outcome** (is the result correct?) and **trajectory** (were the steps correct?). A convincing text response does not prove the external action happened.

| Target | Method | Best use |
| --- | --- | --- |
| Reference answer | exact/semantic comparator | stable tasks with known answers |
| Requirements | checker | multiple valid answers |
| Exact facts and rules | code | dates, limits, schemas, permissions |
| Meaning and quality | LLM judge | clarity, completeness, rubric compliance |

Prefer deterministic checks; use a model judge only when interpretation is genuinely required.

Suite coverage: normal successes; boundary values; missing/conflicting data; unavailable tools; repeated side-effect requests; requirement changes in multi-turn conversations; prompt injection; incorrect handoffs; latency/budget overruns; user cancellation or refusal.

Tool evaluation: correct tool, exact arguments, required order, no unnecessary calls, no duplicated side effects, final response agrees with the real tool result. Use mocks or a sandbox for financial operations and external mutations.

Test the evaluator on labeled examples: known-good pass, known-bad fail, multiple valid solutions pass, incomplete answers not silently completed, rubric applied consistently across wording.

Stability: one success is not reliability. Repeat critical cases and measure pass rate.

```
release gate:
  critical_cases_pass_rate = 100%
  overall_pass_rate >= 95%
  side_effect_errors = 0
  p95_latency <= target
  mean_cost <= budget
```

## 11. CI/CD and deterministic gates

Run cheap objective checks before semantic review:

`format → lint → typecheck → unit tests → integration tests → secret scan → dependency scan → policy checks → agent evals → independent semantic review → human approval → deploy`

Prevent gaming the tests:
- A new test must fail against the old implementation first.
- Changing existing tests requires separate approval.
- Block unexpected skip tags, weakened assertions, disabled linters.
- Block reductions in coverage or test count.
- Require lock files; scan new dependencies.
- Keep gate configuration outside the agent's write scope.
- Re-run tests to detect flakiness.

When a gate fails, return the raw diagnostic (rule ID, file, line, assertion). Stop after limited retries and escalate to a human.

## 12. Observability

Every run produces a trace for debugging and evaluation.

Minimum events: `run_started`, `context_loaded`, `model_called`, `tool_requested`, `tool_validated`, `tool_completed`, `route_selected`, `approval_requested`, `approval_received`, `memory_written`, `evaluation_completed`, `run_completed` / `run_failed` / `run_escalated`.

Record: `run_id`, `trace_id`, `user_id`; timestamp and latency; model, prompt, and tool versions; tool name and safely filtered arguments; token usage and cost; validation result; graph transition; stopping reason.

Never place secrets or unredacted sensitive data in logs.
