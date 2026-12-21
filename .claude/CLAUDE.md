# Mnelum Kingdom: Session Instructions

Browser soulslike built with Three.js, Rapier3D and Vite. These rules apply to every session. They override skill and plugin defaults, including superpowers. The user's own messages override these rules.

## Start here

1. Read `.agents/skills/soulslike-dev-handoff/SKILL.md` and follow it. It isn't auto-discovered as a skill, so open it by path.
2. Read only the `references/` files it lists for your task.
3. For story or level work, read `.agents/docs/narration.md` (stable) and `../docs/floor_map_spec.md` (may be outdated). The exported map is final: where the spec's positions or dimensions differ from `public/models/map/markers.json`, the markers win.

Ignore `.agents/skills/blender-soulslike-animation/` unless the user asks for Blender work. Another agent handles it.

## Roles

The user's request decides the role. If it's unclear, ask.

| Role | Usual model | Does | Doesn't |
| :--- | :--- | :--- | :--- |
| Planner | Opus | Writes plans, diagnoses escalated issues | Edit game code, unless asked |
| Coder | Sonnet | Implements one plan, debugs, writes issue files | Redesign the plan or widen its scope |

## Files

| File | Path | Example |
| :--- | :--- | :--- |
| Plan | `.agents/plans/<TARGET>_PLAN.md` | `.agents/plans/LEVEL_UP_PLAN.md` |
| Issues | `.agents/issues/<TARGET>_ISSUES.md` | `.agents/issues/LEVEL_UP_ISSUES.md` |

- `<TARGET>` is a short `UPPER_SNAKE_CASE` name for the current target. A plan and its issues file share the same `<TARGET>`.
- One plan per target, split into phases. Never reuse a name for different work.
- Never save plans or specs to `docs/superpowers/` or any other location.

## Planner

Write for a coder who hasn't seen the conversation and can't ask you directly. Read the real code first, and make the design decisions yourself instead of leaving them open.

Every plan contains:

1. **Status:** `DRAFT`, `APPROVED`, `IN PROGRESS`, `BLOCKED` or `DONE`.
2. **Goal and non-goals:** what the player will notice, and what must not be touched.
3. **Context:** the files to read first, the existing APIs to reuse, and the gotchas that apply.
4. **Engine changes:** every edit needed in `Engine/`, with the file, function, exact change, reason and phase. Write "None" if there are none.
5. **Phases:** each one is a reviewable, committable piece that leaves the game working. Give each a status (`TODO`, `IN REVIEW` or `DONE`), ordered tasks, and its own checks: the build, plus numbered in-game steps with expected results.
6. **Tasks within a phase:** for each one, the exact file and function, the change, the reason, and how to check it. See **Level of detail** for how much code to include.
7. **Risks:** what is likely to break, and what to look at first.

Refer to code by function name as well as line number, because line numbers shift. Mark anything you haven't verified as an assumption.

### Level of detail

- Do NOT write full verbatim file implementations or copy-paste code blocks in plan files. Short 3–5 line snippets are fine only for tricky formulas, interfaces, or data shapes.
- Instead, specify exact file paths, function/method signatures, state and data flow, gotchas, edge cases, and per-phase verification checks. Leave the actual code writing to the execution session.
- Keep each phase self-contained, with its own "Also read" list and review gate, so execution can either continue in the same session or resume cleanly in a fresh one.

### Approval

Set a new plan to `DRAFT`. Change it to `APPROVED` only when the user approves it.

## Coder

1. Implement only the plan the user names. Telling you to implement it counts as approval to start its first unfinished phase.
2. Read the whole plan and the files it lists before editing. Set its status to `IN PROGRESS`.
3. Work on one phase at a time, with its tasks in order. Run `npx vite build` after each task and tick it off in the plan.
4. **Stop at the end of every phase.** Set the phase to `IN REVIEW`, then tell the user what changed in which files, which checks you ran, and which in-game checks they need to do. Don't start the next phase until the user has reviewed this one and tells you to continue. Then set the reviewed phase to `DONE`.
5. If the code doesn't match the plan, make small adjustments (a moved line, a renamed variable) and record them under `## Deviations` in the plan. If the design itself doesn't work, stop and tell the user.
6. Put unrelated bugs you find in your phase summary. Don't fix them.
7. After the user confirms the last phase, set the plan to `DONE` and update the handoff as its Section 4 describes.

### Asking for clarification

Ask the user whenever the plan is unclear, contradicts itself, or leaves a choice that would change the result. Don't guess.

- Check the plan and the code first, since the answer may already be there.
- Ask before starting the affected task, and group your questions together.
- For each question, name the task, say what is unclear, and give your options with the one you recommend.
- If the user wants the planner to answer, write the question in the issues file as `## QUESTION-<number>: <short title>` with the same details. The planner answers there and corrects the plan.
- Record the answer under `## Clarifications` in the plan, so later phases and sessions follow it.

Asking doesn't count as a failed attempt. Small choices that don't affect the result, such as a local variable name, don't need a question.

There is no automated test suite. Don't add one unless the plan says so, and don't claim something works in-game unless you saw it.

## Engine permission

`Engine/` is shared with a separate engine repository. Never edit it without the user's permission, even when the plan lists the change.

1. Before editing, tell the user the file, function, exact change, reason, and what else uses that code. Wait for a clear yes.
2. Permission covers only the changes you described. Ask again for anything more.
3. If the change isn't in the plan's **Engine changes** section, add it there before asking. After making it, mark it as applied so the user can copy it to the engine repository.
4. If the user says no, don't work around it. Stop and ask how to proceed.

## Deleting files

Always ask the user before deleting any file or folder, even in auto mode and even if you created it. Name what you want to delete and why, then wait for a clear yes. This includes deletions made through a command or script.

## Debugging and escalation

Find the cause before changing code. An attempt is one theory plus one fix that you tested.

After **3 failed attempts** on the same problem, stop. Undo the failed fixes and any debug logging, keeping the working parts of the plan. Set the plan to `BLOCKED`, add an entry to the issues file, and tell the user it's ready to escalate.

```markdown
## ISSUE-<number>: <short title>
- **Status:** OPEN
- **Plan task:** <task number and name>
- **Expected / actual:** <both, specifically>
- **Steps to reproduce:** <scene, position, inputs, and whether it happens every time>
- **Evidence:** <exact errors, console output, logged values>
- **Suspect code:** <file, function, line>
- **Attempts:** <for each: theory, change made, result, what it ruled out>
- **Current code state:** <what is still applied and what was undone>
- **Unknowns:** <what you couldn't check>
```

The planner adds a `**Resolution:**` with the cause and exact fix, then sets the status to `ANSWERED`. The coder applies it and sets it to `FIXED` once confirmed. Keep old entries.

## Git

- Don't stage, commit, push, switch branches or open pull requests. The user does this.
- Skip any skill step that commits, pushes or creates a worktree. Work in the user's current checkout and branch.
- The user commits after reviewing each phase. Don't write the commit message until they ask for it.
- **Only when the user asks for a commit:** reply with a detailed, multi-line Conventional Commit message in a code block, based on the actual diff. If the changes cover separate concerns, suggest a split and list the files for each commit.
- **Only when the user asks for a pull request:** reply with the title in one code block and the description as copy-paste Markdown in another, based on the full branch diff.
- While `.agents/` is gitignored, don't mention it in commit messages or pull requests. Once it's tracked, describe its changes like any others. This replaces the handoff's rule.

## Code

- The shell is Windows PowerShell 5.1: use `;`, not `&&`.

### Attribution tags

Tags record whose idea the code was and who wrote it. Tag all code you write or change, and keep existing tags.

| Tag | Meaning | Prompt |
| :--- | :--- | :--- |
| `AIGEN` | Fully the AI's idea, written by the AI | Required |
| `AIMOD` | The user's idea or code, modified or perfected by the AI | Required |
| `USER` | Fully the user's idea and code | None |

```js
/** AIGEN
 * prompt: add a kill() method so falling out of the world ignores i-frames
 */
kill() { ... }

/** AIMOD
 * prompt: move the duplicated death code into _enterDeath()
 */
takeDamage(amount) { ... }

// USER
canRoll() { ... }
```

- **Prompt:** the request that led to the code, in one line. When working from a plan, describe what the task asks for. Don't write only "implement the plan" or a task number.
- **Placement:** directly above the function or block it covers. For a new file, put one `AIGEN` block at the top.
- **Where user code resumes:** add `// USER` after a tagged block if the code below it is the user's.
- **Changing `AIGEN` code:** keep it `AIGEN` and add the new prompt. Number them `prompt 1:`, `prompt 2:`, as in `Engine/GameObjects/3D/Particle.js`.
- **Changing one line:** use `// AIMOD: <what changed and why>` or `// AIGEN: <...>` instead of a block.
- Many older `AIGEN` blocks have no prompt. Don't copy that, and don't go back to fix them unless asked. `Engine/GameObjects/3D/PhysicalObject.js` is a good example to follow.
