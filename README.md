# CRAM

Study maps, spaced repetition and agent tutors for exam review.

Drop in a syllabus, textbooks, slides, notes and past exams, set the exam date, and CRAM:

1. **Builds a map.** An omp agent reads the sources and creates units (one teachable idea each, with objectives,
   exam weight and source locators) linked by prerequisites, plus starter flashcards. You watch the map grow.
2. **Teaches each unit.** A tutor agent probes what you know, teaches one step at a time with predictions, checks
   and explain-backs (inline questions with a confidence rail and a "your thinking" field), and writes cards for what
   you struggled with.
3. **Gates progress.** A checkpoint quiz (configurable: count, question kinds, difficulty, time limit, pass mark,
   feedback timing, confidence) masters a unit and unlocks the units that depend on it. Pretests, placement quizzes
   ("I already know this") and cumulative mock exams use the same machinery.
4. **Keeps it in memory.** FSRS-6 spaced repetition brings a card back when its predicted recall falls to your target,
   capped so every card is reviewed in the 36 hours before the exam. Reviews interleave units, relearn lapses within
   the session, flag sure-but-wrong answers, and can require typed answers graded by an agent.
5. **Plans every day to the exam.** Learning in prerequisite order, forecast reviews, checkpoints, a mock exam and a
   consolidation day, fitted to the minutes you have each weekday.

Every chat is an omp session and a node on the map. Select any text in a chat to **branch** a new chat from that
point: it keeps the conversation so far and focuses on the passage you picked.

See [docs/architecture.md](docs/architecture.md) for the design and the full list of learning strategies.

## Run

Needs Rust ≥ 1.96, Node ≥ 22.17 with pnpm, and [omp](https://github.com/can1357/oh-my-pi) on `PATH` with a model
configured (agents are optional: everything except map building, tutoring, quiz writing and typed-answer grading works
without them).

```bash
cd web && pnpm install && pnpm build && cd ..   # the UI is embedded into the binary
cargo run --release -p cram-server -- --open     # http://127.0.0.1:7357
```

Options: `--port 7357`, `--listen 127.0.0.1`, `--data DIR` (default `$CRAM_DATA`, else `$XDG_DATA_HOME/cram`,
else `~/.local/share/cram`), `--open`. `OMP_BIN` overrides the omp executable.

There is no login. To use it from a phone over Tailscale, bind the tailnet address
(`--listen <tailscale ip>`); anyone who can reach that address can use it.

## Develop

```bash
cargo run -p cram-server -- --data /tmp/cram-dev   # API on :7357
cd web && pnpm dev                                  # UI on :5173, proxies /api
cargo run -p xtask -- bindings                      # after changing crates/contract
cargo test -p cram-core
```

`web/?fixture=1` runs the UI on built-in demo data without the server.

Layout: `crates/contract` (wire types → `web/src/lib/api/bindings.ts`), `crates/cram-core` (pure logic: FSRS,
graph, sessions, quizzes, planner, insights), `crates/cram-server` (the `cram` binary: SQLite, HTTP/SSE, omp RPC
agents, host tools, prompts in `prompts/`), `web` (SvelteKit static SPA).
