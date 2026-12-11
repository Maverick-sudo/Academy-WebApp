# Agent Teams, Handoffs, and Role Precedence

*(Moved verbatim from `AGENTS.md` — load on demand for multi-agent work, handoffs, or independent reviews. See also `HARNESS.md` §20.)*

## 7. Agent teams and handoffs

A specialist is justified only if it has its own instructions, tools, context, completion criteria, and responsibility boundary. Specialists may share the same underlying model; roles come from instructions, tools, and context.

Prefer structured handoffs over free-form summaries:

### Role Precedence & Multi-Agent Routing

Instruction precedence (highest wins):
`Operator Explicit Approval` > `AGENTS.md` > `HARNESS.md` > `PROGRAMME.md` > `README.md`

- **Chief Technical Lead (Tab 1 / Programme Coordinator):** Read `PROGRAMME.md` and `HARNESS.md` §20 first. Audits live `git status/diff`, issues source-grounded milestone handoffs, challenges W0 plans before edits, and independently re-runs exit gates.
- **IDE Orchestrator (Tab 2):** Read `HARNESS.md` §20 and the active handoff. Executes read-only W0 first, returns a bounded plan with non-overlapping file ownership, coordinates subagents, and produces the 14-point milestone handoff.
- **Specialist Subagents:** Work strictly within assigned files and frozen contracts; never self-approve exit gates.
- **Independent Adversarial Reviewer (Read-Only):** Invoked on fresh context with zero write tools (`HARNESS.md` §9, §20). Must attempt falsification and emit explicit `ACCEPT` or `REJECT`.
- **Security Lead (Read-Only):** Invoked on auth, persistence, sandbox, infra, or release milestones (`HARNESS.md` §20). Holds independent `ACCEPT` / `REJECT` veto authority.

Evaluate: (1) was the task delegated to the right specialist; (2) were the right facts transferred without losing user updates.

## 15. Independent reviewer prompt

You are an independent reviewer. Refer to an independent reviewer Role in Precedence & Multi-Agent Routing
