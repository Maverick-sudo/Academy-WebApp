# Graph and Loop Engineering Reference

*(Moved verbatim from `AGENTS.md` — load on demand when working on workflows, graphs, or bounded agent loops.)*

## 5. Graph engineering

- **Node**: function, model call, agent, waiting state, or human action.
- **Edge**: transition condition and data contract.
- **State**: typed workflow state.

Minimal graph: `START → load_facts() [code] → reason() [model] → validate_output() [code] → END`.

Fan-out/fan-in: independent reads run concurrently; the join waits for all required branches and merges them into a typed object, then `policy_check`.

Routing:
- Use deterministic routing when options are closed and the signal is in structured data:
  ```python
  def route(case):
      if case.missing_fields: return "request_information"
      if case.requires_exception: return "human_review"
      if case.eligible: return "execute_action"
      return "reject"
  ```
- Use the model as a router only for open-ended natural language; validate the chosen route against an allowlist.

Human in the loop: persist state and resume after the decision (`proposed_action → risk_check → high risk → WAITING_FOR_APPROVAL → resume(event) → execute_action`). Do not simulate waiting with a prompt instruction; stop the workflow at the application layer.

## 6. Loop engineering

Loops suit bounded, repetitive, verifiable tasks: `Plan → Act → Observe → Check → Improve`.

Every loop needs: `max_iterations`, `max_duration`, `max_tokens`/`max_cost`, a measurable success condition, an action allowlist, a repeated-failure stop rule, and human escalation after the budget is exhausted.

```python
def run_loop(task, budget, evaluator):
    state = create_state(task)
    for attempt in range(budget.max_iterations):
        proposal = model.act(state)
        action = validate_action(proposal.action)
        observation = execute(action)
        score = evaluator.evaluate(task, observation)
        state.record(proposal, observation, score)
        if score.passed: return success(state)
        if state.cost >= budget.max_cost: break
        if state.repeated_failure_count >= 2: break
    return escalate_to_human(state)
```

Common failures and fixes:
1. Runaway loops (no stop rule) → enforce budgets.
2. Unverified autonomy (agent grades own work in polluted context) → independent evaluator.
3. Uncheckable goals ("make it better") → objective criteria.
4. Excess complexity (one loop builds a large multi-part artifact) → graph with small loops inside nodes.
