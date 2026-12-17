<p align="center">
  <img src="docs/assets/hero-v2.png" width="100%" alt="CRAM: learn it once, keep it until the exam. The CRAM mark, a C dissolving in coral to sky dither with a dot in its mouth, beside CRAM in bold, and a small study map running top to bottom: Vectors and Dot & cross mastered at the top, Partial derivatives being learned and Double integrals ready below them, and Gradient, Lagrange and Divergence locked at the bottom. Underneath, a dithered recall curve drops toward a target line and jumps back up at each review, with the last review landing just before the exam.">
</p>

<p align="center">
  Drop in your syllabus and textbooks, set the exam date, and CRAM turns the course into a map of units you unlock one at a time.<br>
  Agents teach each unit, quizzes prove it, and spaced repetition keeps it in your head until the exam.
</p>

<p align="center">
  <img alt="Rust core" src="https://img.shields.io/badge/Rust-core%20%C2%B7%20axum%20%C2%B7%20SQLite-f3f4f0?style=flat-square&labelColor=141414&logo=rust&logoColor=f3f4f0">
  <img alt="Svelte 5" src="https://img.shields.io/badge/Svelte-5%20%C2%B7%20SvelteKit%203-f3f4f0?style=flat-square&labelColor=141414&logo=svelte&logoColor=f3f4f0">
  <img alt="Agents: oh-my-pi" src="https://img.shields.io/badge/agents-oh--my--pi%20RPC-e98066?style=flat-square&labelColor=141414">
  <img alt="Scheduler: FSRS-7" src="https://img.shields.io/badge/scheduler-FSRS--7%2C%20exam--aware-e98066?style=flat-square&labelColor=141414">
</p>

<p align="center">
  <a href="#how-it-works">How it works</a> ·
  <a href="#a-look-around">A look around</a> ·
  <a href="#why-it-studies-this-way">The learning science</a> ·
  <a href="#agents-wired-in">Agents</a> ·
  <a href="#run-it">Run it</a> ·
  <a href="#reference">Reference</a>
</p>

<br>

Finals week usually goes the same way. You reread the slides, it all feels familiar, and familiar feels like knowing it. Then the exam asks you to use the divergence theorem on a surface you've never seen, and it turns out you recognized it without being able to do it. The parts you studied first, three weeks ago, are already gone.

CRAM is built around what actually works instead. It reads your course material and breaks it into units with real prerequisites, so you learn things in an order that makes sense. A tutor agent teaches each unit by making you predict, answer and explain, not by handing you a summary. A checkpoint quiz has to pass before anything that depends on the unit opens up. After that, every card comes back right when your recall is about to drop below the target, and the scheduler knows when your exam is, so nothing lapses the week before.

<p align="center">
  <img src="docs/screenshots/map-v2.jpg" width="100%" alt="The map for MATH 251, zoomed to fit, running top to bottom by module (Vectors and space, Vector functions, Partial derivatives, Multiple integrals, Vector calculus). Mastered units such as Vectors and the dot product carry a coral dither, Lines and planes is fading in amber, Partial derivatives is being learned as a refresher, and Double integrals, Chain rule and the gradient and the other ready units have a coral outline, two of them marked knew it. Curl and divergence and the Divergence theorem are still locked. Small circles under units are their tutor chats. The sidebar shows the course, its final exam in 11 days, a Begin button for a 22-minute review, and the Study and Course sections.">
</p>
<p align="center"><sub>The map: what you know, what you're learning, and what it unlocks. Screenshots use a demo course.</sub></p>

<br>

## At a glance

<table>
  <tr>
    <td width="33%" valign="top">
      <b>Map</b><br>
      <sub>An agent reads the syllabus, textbook, slides and past exams and splits the course into units (one teachable idea each) linked by what you need to know first.</sub>
    </td>
    <td width="33%" valign="top">
      <b>Learn</b><br>
      <sub>A tutor agent finds where your understanding stops, then teaches one step at a time. It asks you to predict, checks each step, and writes cards for what you got wrong.</sub>
    </td>
    <td width="33%" valign="top">
      <b>Prove</b><br>
      <sub>Checkpoint quizzes you configure: how many questions, which kinds, difficulty, time limit, pass mark. Passing unlocks the next units.</sub>
    </td>
  </tr>
  <tr>
    <td width="33%" valign="top">
      <b>Keep</b><br>
      <sub>FSRS-7 spaced repetition. A card shows up when you're about to forget it, never earlier, and every card gets one last review in the 36 hours before the exam.</sub>
    </td>
    <td width="33%" valign="top">
      <b>Plan</b><br>
      <sub>A day-by-day plan from today to the exam that follows what you actually do: a short day rolls the rest forward, a long one moves it up. It saves room for a mock exam and a light last day. No hours to fill in.</sub>
    </td>
    <td width="33%" valign="top">
      <b>Branch</b><br>
      <sub>Select any sentence an agent wrote and branch a new chat from it. The branch keeps the conversation up to that point and shows up on the map under its parent.</sub>
    </td>
  </tr>
</table>

<br>

## How it works

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/how-it-works-dark-v2.png">
  <img src="docs/assets/how-it-works-light-v2.png" width="100%" alt="Eight steps. Your course material and the exam date go to a builder agent, which reads it all and makes the map: units running top to bottom, prerequisites above what they unlock. Find what you know asks a short run of questions, each with how sure you are before the reveal, and colours the map as known, some of it or new; the plan is built from it. A tutor agent teaches the unit with lesson cards and figures, then probe, predict, check, and writes cards from what you miss. A checkpoint proves it, and a pass unlocks the units that depend on it. FSRS-7 spaced review brings each card back as recall reaches the target, with one more review before the exam. Underneath, the plan lays out each day from today to the exam: learn, checkpoint, review, rest, a mock exam, a consolidation day, then the exam.">
</picture>

**You bring the course.** Tell CRAM about it in your own words, typed or spoken: the class, the exam, what worries you. An agent picks out the name and the exam date and time, and the next few short steps come prefilled for you to check. Then add whatever material you've got. PDFs are fine (agents read them page range by page range), and so are links to web pages and videos.

**The builder reads it.** It starts with the syllabus (what's covered, what's weighted), then the textbook chapters, slides and past exams. Each unit gets three to six objectives written as things you can do ("compute the flux through a closed surface using the divergence theorem"), an honest time estimate, an exam weight from 1 to 3, and page references back into your files. Prerequisites are only added where B really can't be understood without A. You watch the map fill in while it works, and you can tell it to change anything, or stop it.

**It finds what you already know.** Before planning, *Find what you know* asks a short run of questions, about ten minutes, and the map colours itself as you answer: known, some of it, new. Each question asks how sure you are before it shows the answer, because a confident miss is the most useful thing it can find. Anything you're struggling with, you say so, and the plan moves that unit earlier and the tutor starts there.

**You learn a unit.** Press **Begin**, or open the unit and choose *Learn with tutor*. The tutor asks a question or two first to see what you already know. If you clearly know it, it suggests the placement quiz instead of teaching you something twice. Otherwise it goes step by step: predict what happens, see the explanation, answer a check that needs reasoning, explain it back in your own words. Questions are multiple choice by default, with a box to think out loud: pick an answer, say how sure you are from 1 to 10, then check it to see whether it was right, the right choice and why. The tutor reads all of it. Switch the course's *Question types* to *Mixed* and you also get typed, numeric, fill-the-blank, explain and problem questions.

**You prove it.** When every objective has come up, the tutor offers the checkpoint. Pass it (80% by default) and the unit counts as mastered, so everything waiting on it unlocks.

**It stays.** The cards from that unit go into review. Each one comes back when its predicted recall falls to your target (90% by default), and the interval caps so you see it in the last 36 hours before the exam. Miss one and it returns later in the same session until you get it.

**Every day has a plan, and one place to start.** The planner lays units out in prerequisite order, forecasts how many reviews each day will bring, and fits it all into the minutes you said you have. Two days out there's a mock exam, and the last day is only review. **Begin** picks up whatever you left unfinished, or else starts today's next step. If you'd rather choose, the arrow beside it opens *What's next*: the units open to you now and the ones a step away. No counts, no backlog.

<br>

## A look around

### Agents that change your study state

<img src="docs/screenshots/agents-v2.jpg" width="100%" alt="The MATH 251 map with the agent dock open beside it on the Partial derivatives tutor chat. The chat shows a link to its branch, Why hold y fixed?, the tool line 'Added 3 cards to Partial derivatives', and an inline question: for g(x, y) = e to the xy, which is g sub y, with four numbered choices, a how-sure rail from 1 to 10 running Guess, Unsure, Sure, a your-thinking box, I'm stuck: hint and Check. Below it the message box waits for the answer, with Effort: Normal.">

Every chat is a real [oh-my-pi](https://github.com/can1357/oh-my-pi) session. Agents don't just talk about your course: they call CRAM's tools to add units, link prerequisites, write and rewrite cards, create quizzes and ask you questions inline. Every tool call shows up in the chat as one quiet line, like "Added 3 cards to Partial derivatives", so you always know what changed. On the map each unit's chats (branches too) hang from its card, and course-wide chats such as the builder sit in the Course chats tray.

Chats live in the **agent dock** on the right, one tab per open chat. Drag its edge to size it, or pick beside the screen, half and half, or full screen; it remembers per course. **All chats** lists every chat in the course with branches under their parent; delete one there, or tick several (shift-click for a range) and delete them at once (it asks first, and branches go with their chat). **+** opens a new chat straight away; its role chip switches between Tutor, Guide and Builder until you send the first message. Press `/` anywhere in a course to open it with the cursor in the box, and `[` to fold the sidebar. Select a sentence in a chat for *New chat from this*: the branch opens in a new tab with the passage quoted, waiting for your question. *Effort* (Low, Medium, Normal, Extra high, Max) sets how hard an agent thinks, per course or per chat.

**Tutor** in the course sidebar lists your tutor sessions by topic: the units that have sessions, in map order under their module, plus *Whole course*, each with its count. Pick one to see its sessions, newest first, with where each stopped (*Step 2 of 5*, *Finished*); a session opens in the dock. Each topic has *New session*, and the top has a filter and *Continue last session*.

<img src="docs/screenshots/dock-v2.jpg" width="100%" alt="The dock at half and half beside the map, with two tabs, Why hold y fixed? and Partial derivatives. The All chats list is open: Derivatives as slopes, Learning Vectors and the dot product and Partial derivatives are tutor chats waiting on your turn, Why hold y fixed? sits indented under Partial derivatives as its branch, and Built the map is the builder chat from 22 days ago. Under the list the branch's answer explains that f sub x is defined by freezing y.">

Open a unit on the map and its panel keeps the essentials in view, status, mastery and recall, over three tabs: **About** (what it is, **Needs first** and **Unlocks**, which you can edit, and why it's locked if it is), **Your level** (what you knew, how it's holding, *I'm struggling with this*) and **Study** (every way to learn, check or prove it). The foot always offers the step that makes sense now, with one other way in beside it.

<img src="docs/screenshots/unit-v2.jpg" width="100%" alt="The Partial derivatives unit open in its panel beside the map: Learning, 35% mastery and 88% recall; the About tab with its summary, three objectives, Needs first: Functions of several variables, Unlocks: Chain rule and the gradient and Curl and divergence, each with an Add button, and its module, 55 minutes to learn, central on the exam. The foot offers Continue with tutor and Checkpoint quiz.">

### Quick cram, for one thing

Not everything needs a course. Type a topic into Home's *What are we studying today?* field and a quick cram starts on it (name a course or one of its units instead and that opens). **Quick cram** in Home's header asks the same one thing, what you want to go over, and takes anything you want to go from: pasted text, files, links. Every link is checked as you add it, and if anything fails nothing is left half made. Then a tutor chat opens on it in the dock straight away. It's the same tutor as everywhere else, with step-by-step lessons, inline questions, cards and a quiz to check yourself, just aimed at that one topic for about twenty minutes. Behind it is a light course with no map, exam or plan to set up. It shows on Home marked *quick cram*, its cards come back for review like any others, and you delete it from its settings.

### Reviews at the forgetting point

<img src="docs/screenshots/review-v2.jpg" width="100%" alt="A review card from Lines and planes, marked 'at the forgetting point': Equation of the plane through (x0, y0, z0) with normal ⟨a, b, c⟩, with the answer a(x − x0) + b(y − y0) + c(z − z0) = 0 revealed. Four grade buttons with their keys and when the card comes back: Again (1, again soon), Good (2, back in 6 days), Hard (shift 1, back in 3 days), Easy (shift 2, back in 9 days).">

Reviews take over the screen, one card at a time. Say how sure you are, recall the answer (or type it, and an agent grades explanations), then grade yourself. Each button tells you when the card will come back. Sessions mix units, so you have to work out which idea a card is asking about. There's no backlog counter. When a session is done it says so, lists anything you were sure about and still got wrong, and offers to have the tutor go over those.

### Quizzes you set up yourself

<table>
  <tr>
    <td width="50%" valign="top"><img src="docs/screenshots/quiz-v2.jpg" alt="A checkpoint question for Partial derivatives, question 1 of 5 with 14:58 left on the clock: if f(x, y) = x³y², what is f sub xy, with four numbered choices, the second picked, the how-sure rail set to 6 of 10 (Unsure), Not sure and I don't know buttons, and Check with its Enter key"></td>
    <td width="50%" valign="top"><img src="docs/screenshots/results-v2.jpg" alt="Checkpoint results for Functions of several variables: 75% against an 80% pass mark, Not yet, with Learn what you missed with the tutor first, then Retake, Back to the map and Make cards from my misses; a breakdown by objective; and each question with what you answered, the answer and why"></td>
  </tr>
</table>

There are five kinds: a **pretest** before you learn something (getting it wrong first makes the explanation stick), a **checkpoint** to master a unit, a **placement** quiz to test out of one, **practice** on anything you pick on the map, and a cumulative **mock exam** weighted the way the course is. You choose the count, the question types, difficulty (including *adaptive*, which goes after your weak objectives), time limit, pass mark, whether feedback comes after each question or only at the end, and anything else the question writer should know. The count can be **Auto**, the default for practice and mock exams: the writer first plans one question per distinct thing in scope, every objective covered once with nothing asked twice and no filler, then writes exactly that many, so the quiz shows *Planning the questions* before *Writing 13 of 24*. Questions are multiple choice unless the course is set to *Mixed*. Click a choice (or press 1 to 9), set how sure you are on the rail, then press Enter or *Check*; until then you can change your pick. *Not sure* (N) and *I don't know* (0) count as not known and skip the how-sure question. With feedback after each question you see right away whether it was right, the right choice and why. Answers you were sure about and got wrong become cards on their own, and one button turns every other miss into a card.

When a checkpoint doesn't pass, the results lead with *Learn what you missed with the tutor*: a lesson that starts from that quiz and goes over where you slipped, after which you pick what's next. *Retake* and *Make cards from my misses* sit just below.

### A plan to exam day

<img src="docs/screenshots/plan-v2.jpg" width="100%" alt="The Plan view: a note at the top saying Comfortable, everything fits before the exam with room to spare for a bad day, the mock exam on Saturday, Dec 19, three days out, and no new units in the last two days. Below, day columns from Today through Wednesday with minutes free and minutes planned: today is Review 9 cards and Prove it for the 2 units you know; the next days hold reviews, a refresher on Partial derivatives, checkpoints and Learn items for Extrema and Lagrange multipliers and Line integrals and Green's theorem.">

The plan is recomputed every time something changes; it lives on the course's *Exam prep* page, under a gauge of how ready you are (one tick per unit: strong, shaky or not started) and above the chapters, which open down to each unit's objectives and how your quiz answers on them went. The plan is a road with a stop a day and you on today's; each stop counts its steps, and picking one lists them, ready to start. What's left is spread evenly over the days left (two units a day without an exam date), so a skipped day just moves the work forward and an extra one pulls the next units up; nothing turns red and nothing is dropped. One line at the top says whether you're on track, ahead by a few units or behind by a few and already adjusted, and a stop before today's on the road says the same.

### What you actually know

<img src="docs/screenshots/insights-v2.jpg" width="100%" alt="Insights: a dithered chart of predicted recall if you stopped reviewing today, falling from 88% today to 73% at the exam on Dec 22, under a dashed 90% target line; how sure versus how right (when you guess you're right 49% of the time, when you're unsure 100%, when you're sure 93%); the weakest objectives; and mistakes with confident ones first, each with Make a card and Ask the tutor, plus Ask the tutor about the sure ones.">

The forecast shows where your recall goes if you stop reviewing today, which is the reason the reviews are worth doing. Calibration tells you whether "sure" means anything when you say it. Mistakes are listed with the ones you were confident about first, because those are the ones worth fixing.

### Share a course with your class

<img src="docs/screenshots/share-page-v2.jpg" width="100%" alt="The share page for MATH 251 on cram.songseeker.cc: the CRAM mark at the top, the course name in pixel type, Calculus III, Engineering Mathematics III, shared by Zachary, a Final exam · Dec 22, 2026 chip, a dithered recall curve that jumps back up at each review, a note from Zachary about which sections and chapters it covers, Open in CRAM and Download .cram buttons, and the five modules listed on the right.">

<table>
  <tr>
    <td width="50%" valign="top"><img src="docs/screenshots/share-sheet-v2.jpg" alt="The Share sheet for MATH 251: Send to a friend with Priya, Marcus and Ana; the share link with Copy and Open share page, revision 2 published 3 days ago, a note that the course has changed since then, what it includes (whole course, quizzes, exam date, from Michael), Change what's included, Stop sharing this link, Download .cram and Publish update"></td>
    <td width="50%" valign="top"><img src="docs/screenshots/update-banner-v2.jpg" alt="An imported ECEN 214 map with a banner at the top: Priya updated this course, 2 new units, 1 changed unit, 1 removed unit, 6 new cards, 14 changed cards, 1 removed card; revision 4; your progress and your own edits stay as they are; Apply and Later"></td>
  </tr>
</table>

Once one person has built a good map, the rest of the class shouldn't have to. Share a course as a `.cram` file, or publish it as a link on [cram.songseeker.cc](https://cram.songseeker.cc). You pick what goes in: the whole course or just a branch of the map, and whether to include quizzes, chats, the exam date and the sources. Sources are off by default, since most textbooks aren't yours to hand out; that choice covers web links too, and the sheet lists them before anything is published. Page references always come along. Turn on **Works without AI** and the course's Find what you know questions go in with their answers, so a friend without omp is still placed; if the course has none yet, the sheet offers to write them. A published link also shows as a QR code for a phone to scan. Your own progress never leaves your machine.

Whoever opens the link presses **Open in CRAM**, sees what's in it, and picks **Take it as it is** (no AI at all) or **Edit it for me** (Find what you know first, so the plan fits them), with the map and cards and fresh progress either way. Links in a shared course are listed there too, and agents only open them once you allow it. When you fix a card or add a unit and publish an update, they get a banner and can apply it. Their reviews and checkpoint results stay, any card they edited keeps their version, and a unit you removed stays on their side if they'd already started it. The format and merge rules are in [`docs/sharing.md`](docs/sharing.md).

### Friends, if you want them

You never need an account. CRAM offers one once, with *Use without an account* right beside it, and doesn't ask again. If you do sign in, it's a short code you type at `cram.songseeker.cc/link` on any device, so it works the same in the desktop app and on your phone. Then you get a profile with the courses you choose to show, friends, and courses sent straight to them with a note only they see. What friends send lands in the bell's inbox on Home and in the course sidebar, beside cards ready to review, updates to courses you added from a link, friend requests and exams in the next three days. Nobody can find you by your email unless you turn that on; friends add each other with an invite code instead. You can block anyone, go offline any time, and delete the online account in one step, keeping everything on your computer. The service's privacy page lists what it keeps in plain words. Accounts aren't switched on at cram.songseeker.cc yet ([`share/DEPLOY.md`](share/DEPLOY.md)); until then CRAM says so and offers a profile kept on this computer.

### On your phone

<table>
  <tr>
    <td width="25%" valign="top"><img src="docs/screenshots/review-phone-v2.jpg" alt="A review card on a phone, asking how sure you are before Show the answer"></td>
    <td width="25%" valign="top"><img src="docs/screenshots/plan-phone-v2.jpg" alt="The plan on a phone: the Comfortable note and today's column, with the tab bar along the bottom"></td>
    <td width="25%" valign="top"><img src="docs/screenshots/insights-phone-v2.jpg" alt="Insights on a phone: the recall forecast and how sure versus how right"></td>
    <td width="25%" valign="top"><img src="docs/screenshots/results-phone-v2.jpg" alt="Checkpoint results on a phone: 75% against an 80% pass mark, Not yet, Learn what you missed with the tutor, and the breakdown by objective"></td>
  </tr>
</table>

Run CRAM on your laptop, bind it to your Tailscale address, and short reviews work from your phone.

<br>

## Why it studies this way

Most of these come from decades of memory research. Dunlosky et al. (2013) is a readable overview of which study techniques hold up.

| What the research says | What CRAM does |
| --- | --- |
| Testing yourself beats rereading (Roediger & Karpicke, 2006) | Reviews and quizzes are recall first; you can require typed answers. |
| Spacing beats massing, and the best gap depends on how long you need to remember (Cepeda et al., 2006) | FSRS-7 schedules each card at your target recall, with intervals capped by the exam date. |
| Relearning a missed item until you get it, across sessions, makes it last (Rawson, Dunlosky & Sciartelli, 2013) | A missed card comes back in the same session; a card you keep missing is flagged as a leech for the tutor to rewrite or split. |
| Mixing problem types beats blocking them (Rohrer & Taylor, 2007) | Sessions interleave units; quizzes pull from prerequisites; mock exams mix everything. |
| Don't move on until the basics are solid (Bloom, 1968) | Prerequisite gating, and a pass mark before a unit counts as mastered. |
| Trying before you're taught helps, even when you're wrong (Richland, Kornell & Kao, 2009) | Pretests, and the tutor's predict-first questions. |
| Producing an answer beats reading it (Slamecka & Graf, 1978) | Cloze cards, prediction prompts, explain-it-back questions. |
| Mistakes you were sure about get corrected best (Butterfield & Metcalfe, 2001) | Confidence before every reveal; sure-but-wrong answers are flagged and come back within a day. |
| Worked examples, then faded ones, then problems alone (Renkl & Atkinson, 2003) | How the tutor teaches procedures; problem cards carry full worked solutions. |
| Seeing a picture and the words together helps (dual coding) | Agents draw small diagrams; math renders properly everywhere. |

The scheduler is [FSRS-7](https://open-spaced-repetition.github.io/ts-fsrs/guide/model/fsrs-7), checked against the reference [fsrs-rs 7.0.0](https://github.com/open-spaced-repetition/fsrs-rs): on a fixed sequence of grades with fractional gaps, same-day reviews included, recall, stability, difficulty and intervals match to within 1e-4 at every step. It starts from the published default weights; once you have 1000 reviews across your courses it fits them to you, and keeps the fit only if it predicts your latest reviews better than the defaults.

<br>

## Agents, wired in

Each chat runs as an `omp --mode rpc` child process with a system prompt for its role and CRAM's tools registered as host tools.

| Role | Does | Tools |
| --- | --- | --- |
| Builder | Reads the sources, designs units and prerequisites, seeds cards | `course_overview` `create_units` `link_prereqs` `update_unit` `add_link` `add_cards` … |
| Tutor | Teaches one unit: probe, predict, check, explain back, worked examples | `unit_detail` `learner_profile` `ask_learner` `new_question` `add_cards` `update_card` `make_quiz` … |
| Guide | Answers anything about the course and can change anything; every branch is a Guide | all of the above |
| Quiz writer | Plans an Auto quiz (one point per distinct thing to test), then writes questions against the objectives and your sources, of the kinds the course's question types allow | `plan_questions` `submit_questions` |
| Priming writer | Writes the Find what you know questions, three per unit | `submit_priming_questions` |
| Grader | Scores explanations and problems against a model answer | `submit_grade` |
| Hearer | Picks the course name and the exam out of what you said on New course's first step | `submit_heard` |

`ask_learner` puts a question card in the chat and waits for your answer, so a lesson feels like a conversation rather than a lecture. Branching uses omp's own session fork, so a branch really does start from the parent's exact history. At most three chat processes run at once (laptops have finite memory); idle ones close and resume from their session file when you come back.

Agents draw instead of describing. Anywhere they write Markdown (chat replies, lesson cards, questions, cards) a ```` ```figure ```` block of JSON becomes a real figure in CRAM's look: function plots, tangents and secants, shaded areas, vectors and geometry, number lines, with KaTeX labels, a readout of the curve under your pointer, and sliders you drag to watch something change (a secant turning into the tangent as h shrinks). The server checks every figure an agent sends through a tool and hands a bad one back naming the item and the problem, so what reaches you draws. Flows and sequences stay ```` ```mermaid ````, in the same palette.

<img src="docs/screenshots/figure-v2.jpg" width="100%" alt="The dock at full screen on a tutor chat called Derivatives as slopes. Under the question 'Why is the derivative the slope of the tangent line?', the tutor's reply explains the secant through x = 1 and x = 1 + h, then draws y = x² with a dashed tangent of slope 2 and a secant labelled slope 2 + h, a slider for h set to 0.80, and a readout of x 1.54 and y 2.38 where the pointer rests. Below it, a Lesson card begins: The derivative is the slope of the tangent.">

Agents are optional. Without omp on your `PATH` CRAM says so in one calm line, and you can still build the map and write cards by hand, review and follow the plan; New course starts at the name. Quiz writing, tutoring, Find what you know questions and grading explanations are the parts that need an agent.

The prompts are plain Markdown in [`crates/cram-server/prompts/`](crates/cram-server/prompts/). Edit them and rebuild.

<br>

## Run it

CRAM runs on your own computer, either as a desktop app or as a small server you open in the browser. Both keep their library in the same place (`~/.local/share/cram`), so you can switch between them. The agents need [oh-my-pi](https://github.com/can1357/oh-my-pi) with a model set up.

### Desktop app (Linux)

- **Nix:** `nix run github:nunera/cram#cram-desktop`. Install omp yourself; the app uses the one on your `PATH`.
- **AppImage or .deb:** from [Releases](https://github.com/nunera/cram/releases), once one is published. They include omp (MIT licensed), and an `omp` on your `PATH` takes precedence. On NixOS, use the Nix line above instead.
- **From source:** with the Tauri CLI (`cargo install tauri-cli --version '^2' --locked`) and the [Tauri Linux dependencies](https://v2.tauri.app/start/prerequisites/#linux), or inside `nix develop`:

  ```bash
  cd apps/desktop
  cargo tauri build          # builds the UI first; AppImage and .deb land in target/release/bundle/
  ```

The app runs the server inside itself on `127.0.0.1:7357` (or a free port if that one is busy) and stops it, agents included, when you close the window. If `cram` is already running from a terminal, the app opens a window on that one instead. **Open in CRAM** on a share page opens the app through its `cram://` link. Set `CRAM_DATA` to use a different library folder and `CRAM_PORT` to use a different port.

### Command line

You need Rust 1.96 or newer and Node 22.17+ with pnpm. With Nix, `nix run github:nunera/cram` does all of this.

```bash
# from a checkout of this repo
(cd web && pnpm install && pnpm build)        # the UI gets embedded into the binary
cargo build --release -p cram-server
./target/release/cram --open                  # http://127.0.0.1:7357
```

| Flag | Default | |
| --- | --- | --- |
| `--port` | `7357` | |
| `--listen` | `127.0.0.1` | Use your Tailscale IP to reach it from your phone, and open CRAM at that IP. It only answers to the address it listens on and to `127.0.0.1`/`localhost`, and only takes changes from its own pages, so another website open in your browser can't use it. There's no login, so anyone who can reach the address can use it. |
| `--data` | `$CRAM_DATA`, else `$XDG_DATA_HOME/cram`, else `~/.local/share/cram` | SQLite database, uploaded sources, agent sessions |
| `--open` | off | Opens the browser once it's listening |

`OMP_BIN` points at a different omp executable.

### Talking to New course and the chats

New course's first step, "Tell omp about this course", listens to you, and so does the mic under Send in every chat's message box (the dock and the Cat tutor): tap it, talk, and the words appear in the box; tap again to stop. Chrome and Safari hear you with their own speech recognition. Firefox, the desktop app and Chromium builds without Google's speech service record the mic instead, and the CRAM server turns it into words with [whisper.cpp](https://github.com/ggml-org/whisper.cpp) on your computer, a few seconds at a time so the words show up as you talk.

1. Install whisper.cpp and ffmpeg. CRAM's Nix packages (`cram` and `cram-desktop`) bring both. Elsewhere use `nixpkgs#whisper-cpp nixpkgs#ffmpeg`, `brew install whisper-cpp ffmpeg`, or your distribution's ffmpeg with a [whisper.cpp build](https://github.com/ggml-org/whisper.cpp). CRAM runs `whisper-cli` and `ffmpeg` from your `PATH`, or `WHISPER_BIN` and `FFMPEG_BIN`.
2. The first time you tap the mic, CRAM downloads the speech model `ggml-base.en.bin` (148 MB, English) into `models/` in the data folder and shows its progress. `CRAM_WHISPER_MODEL` picks another: a model name such as `small` (any language) or `medium.en`, downloaded the same way, or the absolute path of a model you already have.

Without them New course and the mic say what to install, and you type instead.

### Unit notes from your PDFs

A unit's **Write notes** reads every page the unit cites in your PDF books and checks the notes against those pages (see [docs/notes.md](docs/notes.md)). CRAM reads PDF pages with poppler's `pdftotext`, and a PDF's own page labels with `qpdf` if it is there; CRAM's Nix packages bring both. Elsewhere use `nixpkgs#poppler-utils nixpkgs#qpdf` or `brew install poppler qpdf`; `PDFTOTEXT_BIN` and `QPDF_BIN` point at other copies. Without `pdftotext`, notes are written without page checks and the unit page says so.

**Voice** on a PDF book's row on Sources has CRAM read 18 sample pages of it and write a short card (its symbols, how its worked examples are laid out, its tone, its names for rules) that the tutor, notes and quizzes follow, each behind a switch in Settings › Voice, where the card can also be edited (see [docs/voice.md](docs/voice.md)).

### Cat tutor voices

The Cat tutor (the easter egg: type `meow`) talks in one of three ways, switched in its stage's bar: **Voice** (the default), **Meows** (cat chatter made in the browser, no files needed) or **Off**. Voice is [Piper](https://github.com/rhasspy/piper), run by the CRAM server so it sounds the same in the browser, the desktop app and on your phone. Without Piper the cat uses the browser's own voice, and where there is none it writes in silence.

1. Install Piper: on NixOS `nixpkgs#piper-tts` (`environment.systemPackages = [ pkgs.piper-tts ];`), elsewhere `pipx install piper-tts` or a [release build](https://github.com/rhasspy/piper/releases). CRAM runs `piper` from your `PATH`, or `PIPER_BIN`.
2. Download a voice, both its `.onnx` and its `.onnx.json`, from [rhasspy/piper-voices](https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_US) (`en_US-amy-medium` or `en_US-lessac-medium` are good) into `voices/` in the data folder, `~/.local/share/cram/voices/`. CRAM uses the first one there by name, or the `.onnx` that `CRAM_VOICE` names.
3. No restart needed: each message asks for Piper anew, and the bar shows `Voice: Piper` once it speaks.

<p align="center">
  <img src="docs/screenshots/cat-v2.jpg" width="60%" alt="The Cat tutor's stage on the Partial derivatives chat: a ginger cat in black glasses lounging on an open book in front of a whiteboard, where the tutor's last message is written out by hand with its limit formula. On the right is the same inline question as in the dock, and the bar at the top has Meows, Voice and Off.">
</p>
<p align="center"><sub>Same tutor and the same questions, with a whiteboard and a cat in glasses.</sub></p>

<br>

## Reference

<details>
<summary><b>Layout</b></summary>

| Path | What |
| --- | --- |
| [`crates/contract`](crates/contract/src/lib.rs) | Every type that crosses the wire. TypeScript bindings are generated from it into `web/src/lib/api/bindings.ts`. |
| [`crates/cram-core`](crates/cram-core/src) | Pure logic, no IO and no clock: FSRS-7, unit states and gating, review sessions, quiz grading and allocation, the planner, insights. |
| [`crates/cram-server`](crates/cram-server/src) | The `cram` binary: SQLite storage, the HTTP API and event stream, the omp driver, host tools, quiz and grading workers, the embedded UI. |
| [`web`](web/src) | SvelteKit static SPA. The dither look is ported from Puppy's lab into `src/lib/dx/`. |
| [`brand`](brand) | The CRAM mark: every size of the mark and its coral tile, lockups, app icons, favicons and the animated mark, all drawn by [`brand/cram-mark.js`](brand/cram-mark.js). |
| [`docs/architecture.md`](docs/architecture.md) | The design: core API, planner rules, every HTTP route, the app's shell, the agent protocol and host tools. |
| [`share`](share/src) | The share service and the optional accounts: a Cloudflare Worker with R2 storage behind `cram.songseeker.cc`. See [`docs/sharing.md`](docs/sharing.md); deploying is [`share/DEPLOY.md`](share/DEPLOY.md). |

</details>

<details>
<summary><b>Develop</b></summary>

```bash
export CRAM_DEV_ORIGIN=http://127.0.0.1:5173       # the server takes changes only from its own pages and this one
cargo run -p cram-server -- --data /tmp/cram-dev    # API on :7357
cd web && pnpm dev                                  # UI on :5173, proxies /api
cargo run -p xtask -- bindings                      # after changing crates/contract
cargo test -p cram-core                             # scheduler, graph, sessions, quizzes, planner
cargo clippy --workspace --all-targets              # inside nix develop
cd web && pnpm check
cd share && pnpm test && pnpm check                 # the share service, in the Workers runtime
```

The share service deploys only through `pnpm run deploy` in `share/`, which runs `pnpm run deploy:check` first (secrets, R2 lifecycle rules, type check, tests) and refuses while anything is missing. The steps are in [`share/DEPLOY.md`](share/DEPLOY.md).

`http://127.0.0.1:5173/?fixture=1` runs the UI on a built-in demo course without the server. It's marked *Demo data* on screen and isn't part of production builds.

The README art lives in [`docs/assets/src/`](docs/assets/src/) as HTML pages that use the app's fonts and Bayer dither. Render them with `playwright-cli run-code --filename=docs/assets/src/render.js`.

</details>

<details>
<summary><b>Defaults</b></summary>

| Setting | Default |
| --- | --- |
| Target recall | 90% |
| Checkpoint pass mark | 80% |
| Gating | Strict (locked until prerequisites are mastered) |
| New cards per day | 20 |
| Mock exam | 2 days before the exam, 30 questions, 90 minutes |
| Learning steps | 1 min, 10 min; relearning 10 min |
| Leech | 6 lapses, then the tutor rewrites the card |
| Question types | Multiple choice (*Mixed* adds typed, numeric, cloze, explain and problem questions) |
| Effort | Normal, omp's usual (Low and Medium think less, Extra high and Max longer) |

All of these are per course, in Settings.

</details>
