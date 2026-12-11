# Agent Architecture, Design, and Production Reference

*(Moved verbatim from `AGENTS.md` — load on demand when designing or auditing agent architecture, tools, or release readiness.)*

## 1. Core idea

A reliable agent is a software system built around a model, not a large prompt.

```
Agent system = Model + Tools + State + Control flow + Guardrails + Evals
```

| Need | Use |
| --- | --- |
| Deterministic work | function or service |
| Ambiguous reasoning | the model |
| Mandatory sequence | workflow or graph |
| Iterative improvement | bounded loop |
| Irreversible action | validation + confirmation + audit |

Use the model for interpretation, reasoning, and decisions under uncertainty. Use code for exact calculations, mandatory checks, permissions, critical sequencing, and irreversible actions. Do not ask a model to "be accurate" where code can guarantee accuracy.

## 2. Choosing an architecture

Start with the smallest design that works. Add complexity only for a measurable reason.

| Architecture | Best fit | Strength | Risk |
| --- | --- | --- | --- |
| Single agent | Small task, few tools, adaptive order | Simple, flexible | Loses control as complexity grows |
| Sequential workflow | Fixed step order | Predictable | Inflexible |
| Parallel workflow | Independent subtasks | Lower latency | Cost, merge complexity |
| Agent team | Stable specialist responsibilities | Isolated instructions/context | Delegation and handoff failures |
| Graph workflow | Required steps, branches, approvals, pauses | Control, auditability | Engineering overhead |
| Dynamic graph | Shape depends on input | Adaptive | Hard to test and constrain |

Decision tree:
1. Can one model with 2–5 tools solve it reliably? Yes → one agent.
2. Stable, independent areas of responsibility? → specialist agents.
3. Mandatory steps, financial actions, approvals, or policy? → graph with deterministic nodes.
4. Independent reads or research? → run in parallel, then join/synthesize.
5. Work must repeat until an objective standard is met? → bounded loop with an external evaluator.

Do not build a graph just because a system is "agentic". Use one when you need explicit control over required steps, parallelism, data dependencies, stopping points, human decisions, or the path that produced a result.

## 3. Production architecture

```
User / Event
  → Input validation → Authentication / Authorization
  → Deterministic router
      ├─ Simple response
      ├─ Single-agent loop
      ├─ Sequential workflow
      └─ Graph workflow
           ├─ Data retrieval nodes
           ├─ Model reasoning nodes
           ├─ Deterministic policy nodes
           ├─ Tool/action nodes
           ├─ Independent reviewer
           └─ Human approval
  → Output validation → Audit log → Response
```

Four layers around the model:

- **Learn**: give only relevant, current context: a concise repo/domain map, current plan and task state, relevant docs, skills loaded on demand, exact user facts and relevant semantic memories. Never put an entire handbook in the system prompt.
- **Guard**: schema validation, type checking/compilation, unit and integration tests, linters, secret scanning, SAST and dependency scanning, time/iteration/token/cost budgets, tool and path allowlists, server-side authorization for every action.
- **Review**: separate generation from critique. Use a fresh, independent reviewer context. Compare against requirements and a rubric. Inspect screenshots/video for UI work. Review diffs, architecture, and scope for code changes. Keep final approval with a human for critical operations.
- **Score**: evaluate the whole harness: tool selection, tool arguments, action order, handoff quality, real-world outcome, cost and latency, consistency across runs, regressions after changing model/prompt/tools.

## 4. Tool design

A tool is a contract between the model and the real world. Its public interface should be narrower than the underlying service.

A good tool has: one clear responsibility; strict input schema; structured result; explicit error types; least-privilege access; a timeout; idempotency where possible; a trace ID; a clear split between reads and side effects.

## 13. Suggested project structure

Research Project Structure and form a mental connection between related files and directories.

## 16. Implementation roadmap

1. **Baseline**: one agent; 2–5 read-only tools; strict schemas; full tracing; step and cost limits; 20–30 eval cases.
2. **Safe actions**: separate read/write tools; idempotency keys; policy checks; confirmation for side effects; audit log; mock tools for evals.
3. **Workflow**: typed state; deterministic policy nodes; routing; persistence and resume; human approval; parallel independent reads.
4. **Specialization**: split agents only along stable responsibility boundaries; structured handoffs; separate evals for specialists and coordinator; multi-agent cost controls.
5. **Memory**: session state; structured facts; semantic memory with provenance; async extraction; user inspection and deletion.
6. **Production hardening**: deterministic gates; independent reviewer; CI evals; canary rollout and rollback; quality/cost/latency monitoring; regression cases from every incident.

## 17. Anti-patterns

- One giant prompt instead of an architecture.
- A model with permission to perform any action.
- Unvalidated tool inputs or outputs.
- An agent grading its own work in the same context.
- Loops without iteration, time, and cost budgets.
- Goals like "make it better".
- All memory in one vector database.
- Side effects without idempotency keys.
- Human approval implemented only as a prompt instruction.
- Treating one successful demo as proof of reliability.
- Letting the agent edit tests and gate configuration.
- Adding more agents as a default solution.
- Parallelizing dependent steps.
- Passing an entire chat instead of a structured handoff.
- Claiming success without evidence of the external effect.

## 18. Production checklist

**Architecture**
- [ ] Every model call has a clear reason to exist.
- [ ] Exact rules are implemented in code.
- [ ] Required sequencing is enforced by a workflow.
- [ ] Parallel operations are genuinely independent.
- [ ] Every agent has a clear responsibility boundary.

**Tools and safety**
- [ ] Tool inputs and outputs have schemas.
- [ ] Read and write operations are separated.
- [ ] Side effects require confirmation and are idempotent.
- [ ] Authorization is enforced server-side.
- [ ] Secrets are unavailable to the model and absent from logs.
- [ ] The agent cannot modify its own gates.

**Loops**
- [ ] Iteration, time, token, and cost budgets exist.
- [ ] Success is objectively checkable.
- [ ] Repeated failures stop the loop.
- [ ] Human escalation is available.

**Memory**
- [ ] Session state, facts, semantic memory, and artifacts are separated.
- [ ] Memories include provenance and confidence.
- [ ] Semantic extraction does not block the live path.
- [ ] TTL, correction, and deletion are supported.

**Evaluations**
- [ ] Both outcome and trajectory are tested.
- [ ] Tool choice, arguments, and ordering are covered.
- [ ] Multi-turn and handoff cases exist.
- [ ] Evaluators are tested on labeled examples.
- [ ] Critical cases are repeated.
- [ ] Regressions block release.

**Observability**
- [ ] Every run has a trace.
- [ ] Model, prompt, and tool versions are recorded.
- [ ] Pass rate, p95 latency, and cost are monitored.
- [ ] Incidents become regression cases.

## 19. Compact operating formula

1. Start with one agent.
2. Give it narrow tools.
3. Move exact rules into code.
4. Put mandatory steps in a graph.
5. Run independent steps in parallel.
6. Bound every loop with a budget and a measurable goal.
7. Separate generation from critique.
8. Store facts exactly and understanding semantically.
9. Evaluate both the outcome and the path.
10. Do not release without deterministic gates and regression evals.
