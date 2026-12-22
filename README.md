<p align="center">
  <img src="docs/assets/hero-v2.png" width="100%" alt="CRAM: learn it once, keep it until the exam. The CRAM mark, a C dissolving in coral to sky dither with a dot in its mouth, beside CRAM in bold, and a small study map running top to bottom: Vectors and Dot & cross mastered at the top, Partial derivatives being learned and Double integrals ready below them, and Gradient, Lagrange and Divergence locked at the bottom. Underneath, a dithered recall curve drops toward a target line and jumps back up at each review, with the last review landing just before the exam.">
</p>

<p align="center">
  Drop in your syllabus and textbooks and set the exam date.<br>
  CRAM turns the course into a map of units you unlock one at a time.<br>
  Agents teach each unit, quizzes prove it, and spaced repetition keeps it in your head until the exam.
</p>

<p align="center">
  <a href="#download"><b>Download</b></a> ·
  <a href="#why-cram">Why CRAM</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#a-look-around">A look around</a> ·
  <a href="#why-it-studies-this-way">The learning science</a> ·
  <a href="#agents-wired-in">Agents</a> ·
  <a href="#run-it">Run it</a> ·
  <a href="#reference">Reference</a>
</p>

## Download

<p>
  <a href="https://github.com/nunera/cram/releases/latest/download/CRAM-Setup.exe"><picture><source media="(max-width: 600px)" srcset="docs/assets/download-windows-phone.png"><img src="docs/assets/download-windows.png" width="512" alt="Download for Windows: CRAM-Setup.exe, for Windows 10 and 11"></picture></a>
  <a href="https://github.com/nunera/cram/releases/latest"><img src="docs/assets/download-linux.png" width="158" alt="Linux: AppImage or .deb"></a>
  <a href="#command-line"><img src="docs/assets/download-macos.png" width="158" alt="macOS: build it yourself"></a>
</p>

## Install on Windows

### 1. Download it

Press **Download for Windows** above. CRAM is new, so your browser may hold the file back:

- **Edge:** click **⋯** beside the file, then **Keep**. In the box that opens, click the small arrow on **Delete**, then **Keep anyway**.
- **Chrome:** click *Suspicious download blocked*, then **Download suspicious file**.

### 2. Open the file you downloaded

It's called **CRAM-Setup** and it's in your *Downloads* folder. Double-click it. Windows doesn't know CRAM yet, so it shows a blue box. That's expected if you got the file from this page. Click **More info**, then **Run anyway**:

<picture><source media="(max-width: 600px)" srcset="docs/assets/windows-asks-phone.png"><img src="docs/assets/windows-asks.png" width="100%" alt="The blue box Windows shows, twice. First it says Windows protected your PC: click More info, under the text. Then it also names the app, CRAM-Setup.exe, and its publisher, Unknown publisher: click Run anyway, at the bottom right, beside Don't run."></picture>

No **Run anyway** button? Open *Stuck?* under these steps.

Then keep clicking **Next**, and **Finish** at the end. CRAM opens by itself. On its first page, click **Use without an account**. (**Continue with Google** is for sharing with friends. It doesn't get you a key.)

### 3. Get an API key and paste it

CRAM's tutor runs on an AI account of yours. An API key is the long password that lets it in, and Google's is free to start.

<img align="right" src="docs/screenshots/connect-v3.jpg" width="380" alt="CRAM's Connect your AI screen: Your tutor needs one to think with, paste an API key and it's ready. A box says Paste your API key here, with a Connect button beside it. Under No key yet? are buttons that open Google (free to start), OpenAI and Anthropic.">

1. Open [aistudio.google.com/apikey](https://aistudio.google.com/apikey) and sign in with your own Google account, not your school's. You have to be 18 or older.
2. If a key is already listed, copy it. If not, click **Create API key** and copy the new one.
3. Go back to CRAM, click in the box and press **Ctrl+V**. That's it, your tutor is on.

**Already pay for ChatGPT?** You don't need a key. Click **Sign in with ChatGPT** on that page instead.

From now on, open CRAM from your desktop or the Start menu.

<br clear="both">

<details>
<summary><b>Stuck?</b></summary>

| If… | Then… |
| --- | --- |
| Edge has no arrow on **Delete** | It's an older Edge. Click **Show more**, then **Keep anyway**. |
| *Smart App Control* blocked it | There's no button to get past this one. CRAM only runs with it off: **Windows Security** › **App & browser control** › **Smart App Control settings** › **Off**. It keeps other unknown apps out too, so that's your call. |
| Windows says it only runs apps verified by Microsoft | Your PC is in S mode, which only takes apps from the Microsoft Store. Leaving it is free, but you can't go back: [Microsoft's steps](https://support.microsoft.com/en-us/windows/experience/platform-variants/switching-out-of-s-mode-in-windows). |
| Google won't let you into AI Studio | School accounts are often blocked, so try your own. Or paste a key from [OpenAI](https://platform.openai.com/api-keys) or [Anthropic](https://console.anthropic.com/settings/keys); both need credit on the account. |

</details>

<details>
<summary><b>Updating, changing your key, or removing CRAM</b></summary>

| If… | Then… |
| --- | --- |
| you want the newest version | Download CRAM-Setup again and open it. Your courses stay. |
| you want to use another key | Click the sliders at the top right of CRAM's first page, then **Change it** under *Your AI*. |
| you want to talk instead of typing, or have notes checked against your textbook's pages | Each needs a few more programs: [voice](#talking-to-new-course-and-the-chats), [notes](#unit-notes-from-your-pdfs). |
| you're looking for your courses | They're in `C:\Users\<you>\.local\share\cram`. |
| you want to remove CRAM | Windows **Settings** › **Apps** › **Installed apps** › **CRAM** › **Uninstall**. Your courses stay in that folder until you delete it. |

</details>

<details>
<summary><b>Build it yourself instead</b> (for developers)</summary>

All in PowerShell, and most of it is waiting. You don't need WSL. Copy a box below with the button in its corner, right-click in PowerShell to paste it, and press Enter.

**1. Get the tools.** Press Start, type `powershell`, press Enter, and paste in:

```powershell
winget install --exact --accept-source-agreements --accept-package-agreements Git.Git OpenJS.NodeJS.LTS pnpm.pnpm Rustlang.Rustup oschwartz10612.Poppler QPDF.QPDF
winget install --exact --accept-source-agreements --accept-package-agreements --id Microsoft.VisualStudio.2022.BuildTools --override "--wait --passive --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
setx QPDF_BIN "$env:ProgramFiles\qpdf\bin\qpdf.exe"
$ProgressPreference = 'SilentlyContinue'   # Windows' progress bar makes the next download take ten minutes
irm https://omp.sh/install.ps1 | iex
```

Say yes each time Windows asks for permission. It takes about 7 GB, nearly all of it Microsoft's C++ tools, which CRAM is built with. When it's done, **close PowerShell and open a new one**, or it won't find what you just installed.

Only if your PC has an ARM chip (a Snapdragon laptop, for example), run this too: `rustup default stable-x86_64-pc-windows-msvc --force-non-host`

**2. Build CRAM and open it.**

```powershell
git clone https://github.com/nunera/cram
cd cram
pnpm --dir web install
pnpm --dir web build
cargo install --locked --path crates/cram-server
cram --open
```

The `cargo` line takes several minutes the first time. Then CRAM opens in your browser, at `http://127.0.0.1:7357`, and asks for your API key. Keep the PowerShell window open while you study; closing it stops CRAM.

**From then on, open PowerShell and type `cram --open`.**

| If… | Then… |
| --- | --- |
| you want the newest version | Close CRAM. In the `cram` folder run `git pull`, then step 2 again from `pnpm --dir web install`. |
| PowerShell doesn't know `winget` | Install [App Installer](https://apps.microsoft.com/detail/9nblggh4nns1) from the Microsoft Store and start again at step 1. |
| PowerShell doesn't know `git`, `pnpm`, `cargo`, `omp` or `cram` | Close PowerShell and open a new one. |
| Cargo can't find `link.exe` | The C++ tools didn't finish installing: run the second line of step 1 again. On an ARM PC, run the ARM line under step 1. |

</details>

<br>

## Why CRAM

Finals week usually goes the same way. You reread the slides, it all feels familiar, and familiar feels like knowing it. Then the exam asks you to use the divergence theorem on a surface you've never seen, and it turns out you recognized it without being able to do it. The parts you studied first, three weeks ago, are already gone.

CRAM is built around what actually works instead. It reads your course material and breaks it into units with real prerequisites, so you learn things in an order that makes sense. A tutor agent teaches each unit by making you predict, answer and explain, not by handing you a summary. A checkpoint quiz has to pass before anything that depends on the unit opens up. After that, every card comes back right when your recall is about to drop below the target, and the scheduler knows when your exam is, so nothing lapses the week before.

<p align="center">
  <img src="docs/screenshots/map-v3.jpg" width="100%" alt="The map for MATH 251, zoomed to fit, on a dithered Milky Way of coral, apricot and sky-blue dust with twinkling stars, each module glowing faintly in its label colour behind its cards, and a dithered Saturn with tilted rings in the empty sky to the right. The units run top to bottom by module (Vectors and space, Vector functions, Partial derivatives, Multiple integrals, Vector calculus): Vectors and the dot product, The cross product, Vector functions and space curves and Functions of several variables are mastered with a coral dither, Lines and planes is fading in amber, and Partial derivatives is being learned as a refresher, marked You are here, with a coral path down to Chain rule and the gradient (ready, knew it) and Extrema and Lagrange multipliers, marked Next. Double integrals (knew it), Triple integrals and coordinates (refresher) and Line integrals and Green's theorem are ready, and Curl and divergence and the Divergence theorem are still locked. Two units carry small chat counts. The sidebar has Continue Review, then Map, Tutor, Review and Quizzes under Study and Exam prep, Sources and Settings under Course.">
</p>
<p align="center"><sub>The map: what you know, what you're learning, and what it unlocks. Screenshots use a demo course.</sub></p>

<br>

## At a glance

<table>
  <tr>
    <td width="50%" valign="top">
      <b>Map</b><br>
      An agent reads the syllabus, textbook, slides and past exams and splits the course into units (one teachable idea each) linked by what you need to know first.
    </td>
    <td width="50%" valign="top">
      <b>Learn</b><br>
      A tutor agent finds where your understanding stops, then teaches one step at a time. It asks you to predict, checks each step, and writes cards for what you got wrong.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <b>Prove</b><br>
      Checkpoint quizzes you configure: how many questions, which kinds, difficulty, time limit, pass mark. Passing unlocks the next units.
    </td>
    <td width="50%" valign="top">
      <b>Keep</b><br>
      FSRS-7 spaced repetition. A card shows up when you're about to forget it, never earlier, and every card gets one last review in the 36 hours before the exam.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <b>Exam prep</b><br>
      One page for the exam: how ready you are unit by unit, how your memory is holding, and a road of every topic on it. Behind it, a plan to exam day that follows what you actually do. No hours to fill in.
    </td>
    <td width="50%" valign="top">
      <b>Branch</b><br>
      Select any sentence an agent wrote and branch a new chat from it. The branch keeps the conversation up to that point and shows up on the map under its parent.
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

**The builder reads it.** It starts with the syllabus (what's covered, what's weighted), then the textbook chapters, slides and past exams. Each unit gets a short title (four words at most), three to six objectives written as things you can do ("compute the flux through a closed surface using the divergence theorem"), an honest time estimate, an exam weight from 1 to 3, and page references back into your files. Prerequisites are only added where B really can't be understood without A. You watch the map fill in while it works, and you can tell it to change anything, or stop it.

**It finds what you already know.** Before planning, *Find what you know* asks a short run of questions, about ten minutes, and the map colours itself as you answer: known, some of it, new. Each question asks how sure you are before it shows the answer, because a confident miss is the most useful thing it can find. Anything you're struggling with, you say so, and the plan moves that unit earlier and the tutor starts there.

**You learn a unit.** Press **Continue**, or open the unit and choose *Learn*. The tutor asks a question or two first to see what you already know. If you clearly know it, it suggests the placement quiz instead of teaching you something twice. Otherwise it teaches the way your study recipe says (by default a solved example, then a half-solved one, then your turn): predict what happens, see the explanation, answer a check that needs reasoning, explain it back in your own words. Questions are multiple choice by default, with a box to think out loud: pick an answer, say how sure you are from 1 to 10, then check it to see whether it was right, the right choice and why. The tutor reads all of it. Switch the course's *Question types* to *Mixed* and you also get typed, numeric, fill-the-blank, explain and problem questions.

**You prove it.** When every objective has come up, the tutor offers the checkpoint. Pass it (80% by default) and the unit counts as mastered, so everything waiting on it unlocks.

**It stays.** The cards from that unit go into review. Each one comes back when its predicted recall falls to your target (90% by default), and the interval caps so you see it in the last 36 hours before the exam. Miss one and it returns later in the same session until you get it.

**One place to start.** The planner lays units out in prerequisite order, forecasts how many reviews each day will bring, and spreads what's left evenly over the days to the exam, so a skipped day just moves the work forward and nothing turns red. Two days out there's a mock exam, and the last two days bring no new units. **Continue**, at the top of the sidebar, picks up whatever you left unfinished, or else starts today's next step. If you'd rather choose, the arrow beside it opens *What's next*: the units open to you now and the ones a step away. No counts, no backlog.

<br>

## A look around

### Agents that change your study state

<img src="docs/screenshots/agents-v3.jpg" width="100%" alt="The MATH 251 map with the agent dock open beside it on the Partial derivatives tutor chat, its tab next to the branch Why hold y fixed?. The chat ends an explanation that f sub x of (a, b) is the slope of the curve cut by the plane y = b, with its limit formula numbered (1), then shows a link to the branch Why hold y fixed?, the tool line Added 3 cards to Partial derivatives, and Now one for you, no hints. Pinned above the message box is the open question: for g(x, y) = e to the xy, which is g sub y, with four numbered choices, a how-sure rail from 1 to 10 running Guess, Unsure, Sure, a your-thinking box, I'm stuck: hint and Check. The box underneath says Answer the question above first.">

Every chat is a real [oh-my-pi](https://github.com/can1357/oh-my-pi) session. Agents don't just talk about your course: they call CRAM's tools to add units, link prerequisites, write and rewrite cards, create quizzes and ask you questions inline. Every tool call shows up in the chat as one quiet line, like "Added 3 cards to Partial derivatives", and a run of them folds into one *N steps* line, so you always know what changed. On the map each unit's chats (branches too) hang from its card, and course-wide chats such as the builder sit in the Course chats tray.

Chats live in the **agent dock** on the right, one tab per open chat, each marked with its role. Drag its edge to size it, or pick beside the screen, half and half, or full screen over the sky; it remembers per course. The message box is one terminal line in the role's colour: Send shows once there's text, and a picture, dictation and *Effort* (Low, Medium, Normal, Extra high, Max: how hard an agent thinks, per course or per chat) sit in its **+** menu. A question the agent asked stays pinned just above the box until you answer it. **+** beside the tabs opens a new chat at once, as a draft that starts nothing until your first message; its role button switches it between Tutor, Guide and Builder. **All chats** lists every chat in the course with branches under their parent; delete one there, or tick several (shift-click for a range) and delete them at once (it asks first, and branches go with their chat). Press `/` anywhere in a course to open the dock with the cursor in the box, and `[` to fold the sidebar. Select a sentence in a chat for *New chat from this*: the branch opens in a new tab with the passage quoted, waiting for your question.

<img src="docs/screenshots/dock-v3.jpg" width="100%" alt="The dock at half and half beside the map, with two tabs, Partial derivatives and its branch Why hold y fixed?. The All chats list is open under Every chat in this course and New chat: Derivatives as slopes, Learning Vectors and the dot product and Partial derivatives are tutor chats waiting on your turn, Why hold y fixed? sits indented under Partial derivatives as its branch, and Built the map is the builder chat from 22 days ago. Below the list the branch's answer explains that f sub x is defined by freezing y = b, which turns f into a one-variable function g(x) = f(x, b), so f sub x of (a, b) is g prime of a. The message box at the bottom reads Ask the tutor.">

**Tutor** in the course sidebar lists your tutor sessions, newest first, with whose turn it is, a filter and *Continue last session*; once sessions cover units, a list beside them sorts them by unit in map order. A session opens in the dock.

### A page for every unit

<img src="docs/screenshots/unit-v3.jpg" width="100%" alt="The unit page for Functions of several variables: a Level 0 chip, the title, the line Partial derivatives · 40 min · important on the exam, a Review 1 card button and the More menu open, listing Learn, Notes → Quiz → Fix → Level, Check what I still know, Check it with what it builds on, Practice quiz, Review all its cards, Edit details, Needs and unlocks, Add a card, I'm struggling with this and Delete this unit. On the left are the one-line summary, Goals open (Sketch level curves is new, Show a limit does not exist with two paths is shaky), the Notes and Cards · 2 pills, Generate notes (from every page this unit cites, 4 to 7 minutes), and the unit's two cards, one ready to review.">

Click a unit on the map, or a stop on Exam prep, and its page opens. The head is short: a level chip, the title, one line with its module, time and exam weight, one button for the step that makes sense now, and **More** for every other way to learn, check or prove it, its details, *Needs and unlocks* and *I'm struggling with this*. The summary takes two lines. **Goals** fold open to show each objective as strong, shaky or new, from your answers. **Generate notes** writes the unit's notes from every page it cites in your books, as *Detailed*, *Summary* or *Interactive*, where figures have sliders, worked examples reveal a step at a time, and you predict, put steps in order and explain it back. The notes' parts are numbered pills that stay on top as you scroll (or a quiet list down the left margin, if you'd rather), the cards stay folded until you open them, and the page is *Wide* or *Narrow* per device.

### Quick cram, for one thing

Not everything needs a course. Type a topic into Home's *What are we studying today?* field and a quick cram starts on it (name a course or one of its units instead and that opens). **Quick cram** in Home's header asks the same one thing, what you want to go over, and takes anything you want to go from: pasted text, files, links. Every link is checked as you add it, and if anything fails nothing is left half made. Then a tutor chat opens on it in the dock straight away. It's the same tutor as everywhere else, with step-by-step lessons, inline questions, cards and a quiz to check yourself, just aimed at that one topic for about twenty minutes. Behind it is a light course with no map, exam or plan to set up. It shows on Home marked *quick cram*, its cards come back for review like any others, and you delete it from its settings.

### Reviews at the forgetting point

<table>
  <tr>
    <td width="50%" valign="top"><img src="docs/screenshots/review-v3.jpg" alt="A new multiple-choice review card from Partial derivatives in mono type: a coral > prompt, For f(x, y) = x²y + sin y, f sub x =, and a blinking block cursor, then four choices numbered [1] to [4] in coral (2xy + cos y, x² + cos y, 2xy, x²) with [1] picked. Below, the ten-square how-sure rail is set to 8 of 10, Sure, and Show the answer waits on Space."></td>
    <td width="50%" valign="top"><img src="docs/screenshots/review-back-v3.jpg" alt="The same card flipped over: the question small at the top, then the four choices as a list, 2xy + cos y in a dashed box marked Your pick with a cross and 2xy outlined in purple marked Right answer with a tick, then Why: Hold y fixed, sin y is a constant, so it drops out. Under the card the grade keys are words, Again 1, Good 2, Hard ⇧1 and Easy ⇧2, with Change this card below."></td>
  </tr>
</table>

Reviews take over the screen, one card at a time, set like a terminal: the question after a `>` prompt, and on a multiple-choice card the choices numbered `[1]` to `[4]` for a click or a key. Say how sure you are on ten squares, recall the answer (or pick one, or type it, and an agent grades explanations), then press Space: the card flips over, with the question small above the answer. On a choices card the back marks your pick and the right answer in the list, then says why. Grade yourself with one key, and the card comes back when you're about to forget it. Sessions mix units, so you have to work out which idea a card is asking about. There's no backlog counter. When a session is done it says so, lists anything you were sure about and still got wrong, and offers to have the tutor go over those.

### Quizzes you set up yourself

<table>
  <tr>
    <td width="50%" valign="top"><img src="docs/screenshots/quiz-v3.jpg" alt="A checkpoint question for Partial derivatives, question 1 of 5 with 14:55 on the clock: if f(x, y) = x³y², what is f sub xy, with four numbered choices, the first (6x²y) picked, the how-sure rail at 8 of 10, Sure, Not sure and I don't know buttons, and Check with its Enter key"></td>
    <td width="50%" valign="top"><img src="docs/screenshots/results-v3.jpg" alt="Checkpoint results for Double integrals: 33% against an 80% pass mark, Not yet, with Learn what you missed with the tutor first, then Retake, Back to the map and Make cards from my misses; the unit's level staircase at Level 0 (to Level 1: 3 more right, 1 of them from memory) with Move up anyway and Stay here; the objectives, weakest first; and the first question, right, answered 8 of 10 sure"></td>
  </tr>
</table>

There are five kinds: a **pretest** before you learn something (getting it wrong first makes the explanation stick), a **checkpoint** to master a unit, a **placement** quiz to test out of one, **practice** on anything you pick on the map, and a cumulative **mock exam** weighted the way the course is. You choose the count, the question types, difficulty (including *adaptive*, which goes after your weak objectives), time limit, pass mark, whether feedback comes after each question or only at the end, and anything else the question writer should know. The count can be **Auto**, the default for practice and mock exams: the writer first plans one question per distinct thing in scope, every objective covered once with nothing asked twice and no filler, then writes exactly that many, so the quiz shows *Planning the questions* before *Writing 13 of 24*. Questions are multiple choice unless the course is set to *Mixed*. Click a choice (or press 1 to 9), set how sure you are on the rail, then press Enter or *Check*; until then you can change your pick. *Not sure* (N) and *I don't know* (0) count as not known and skip the how-sure question. With feedback after each question you see right away whether it was right, the right choice and why. Answers you were sure about and got wrong become cards on their own, and one button turns every other miss into a card.

A question's **⋯** menu asks for *New one like this*, a *Harder one*, one that combines it with another unit, or one in exam style; a second agent solves every new question blind before you see it. The same menu flags a question as wrong or unclear, and then it counts nowhere. Each unit has a level from 0 to 5, drawn as a staircase on its page and on quiz results: it climbs when three of your last four first tries are right, at least one of them from memory, with every miss fixed by a fresh twin of the question.

When a checkpoint doesn't pass, the results lead with *Learn what you missed with the tutor*: a lesson that starts from that quiz and goes over where you slipped, after which you pick what's next. *Retake* and *Make cards from my misses* sit just below.

<img src="docs/screenshots/quizzes-v3.jpg" width="100%" alt="The Quizzes page for MATH 251, with Duel a friend and New quiz at the top. Checkpoint, 5, edged in blue: Double integrals (Not yet, 33%), Partial derivatives twice (Ready to take, In progress) and Functions of several variables twice (Passed, 100%; Not yet, 75%), each with its question count and date. Mock exam, 2, in amber: one being written, 15 of 30, and one that couldn't be written. Placement, 1, in coral: Prove it, for Chain rule and the gradient + 1 more.">

The **Quizzes** page groups them by kind, each kind in its own colour, newest first, and names each quiz after the units it covers.

### Exam prep

<img src="docs/screenshots/exam-v3.jpg" width="100%" alt="Exam prep for MATH 251, final exam on Jan 2, in 11 days. The road of topics winds from Vectors and space through Vector functions and Partial derivatives to Multiple integrals and Vector calculus, with a checkpoint flag closing each chapter: the strong stops are solid coral, Lines and planes is shaky, and the road is solid up to you on Partial derivatives and dashed beyond. In the bottom right corner, 30% ready now.">

**Exam prep** is the course's page for the exam: the exam as a road, every unit on it in course order, a checkpoint closing each chapter, and *you* on the unit **Continue** would open, with how ready you are now in the bottom right corner. A stretch of road turns solid once the stop it leaves is started. Click a stop for **Learn**, **Quiz** or **Open**, or a checkpoint for **Take it** or **Practice**; the arrow keys walk the road.

### How you learn

<img src="docs/screenshots/you-v3.jpg" width="100%" alt="How you learn on the profile page: the recipe Show me, then let me with its steps Solved example, Half-solved, Your turn and Checkpoint, the tweaks Notes first (off), Flashcards and Tutor chat, and Change recipe; Your rules, 0 of 8, with Add a rule; Comfort, eight tiles (Read it to me, Bigger text, Short bursts, Calm mode, Simpler English, Typed answers, No timers, Focus mode) over Gentle, Firm and Strict, with Firm chosen; and Tutor habits, 10 of 11 on, from Ask before teaching to Devil's advocate, with Check what you know first off.">

**How you learn**, on your profile, sets how CRAM teaches you in every course. Pick one of eight study recipes from a deck (*Show me, then let me*, *Quiz first*, *Deep notes*, *Socratic sparring*, *Flashcard heavy*, *Problem ladder*, *Last-minute cram* or *Solo, no chat*) and tweak it: notes first, flashcards, the tutor chat. Add up to eight rules of your own, turn on comfort tiles such as *Read it to me*, *Short bursts* (ten-minute pieces with a break between), *Calm mode* or *Typed answers*, and say how strict the tutor should be. Eleven tutor habits sit underneath, one switch each, from *Surprise review* (an older unit drops in now and then) to *Devil's advocate*. The planner, the tutor and the quiz, card and notes writers all follow it, every tutor chat has a chip to change the style or strictness for that chat alone, and when your answers suggest another recipe would suit you better, CRAM says so once, with *Switch* or *Keep*.

### Share a course with your class

<img src="docs/screenshots/share-page-v3.jpg" width="100%" alt="The share page for MATH 251 on cram.songseeker.cc: the CRAM mark, the course name in big pixel type, Calculus III, Engineering Mathematics, Shared by Michael and a Final exam · Dec 28, 2026 chip, a dithered recall curve in coral to sky blue that jumps back up at each review until the exam, a note from Michael (Chapters 12–16 for the Fall 26 final, the way Prof. Lee teaches them), Open in CRAM and Download .cram, and on the right a QR code to open the page on a phone above the list of modules.">

<table>
  <tr>
    <td width="50%" valign="top"><img src="docs/screenshots/share-sheet-v3.jpg" alt="The Share sheet for MATH 251: Send to a friend with Priya, Marcus and Ana, and Pick who to send it to; the share link with Copy, open and QR code buttons; Includes whole course · quizzes · exam date · from Michael, folded; and along the foot Stop sharing, Changed since revision 2 · 3 days ago, Download .cram and Publish update"></td>
    <td width="50%" valign="top"><img src="docs/screenshots/update-banner-v3.jpg" alt="An imported ECEN 214 map with a banner at the top: Priya updated this course, 2 new units, 1 changed unit, 1 removed unit, 6 new cards, 14 changed cards, 1 removed card; revision 4, your progress and your own edits stay as they are; Update and Later. Under it Kirchhoff's laws and Ohm's law is marked You are here, with a path to Nodal analysis, marked Next"></td>
  </tr>
</table>

Once one person has built a good map, the rest of the class shouldn't have to. Share a course as a `.cram` file, or publish it as a link on [cram.songseeker.cc](https://cram.songseeker.cc). You pick what goes in: the whole course or just a branch of the map, and whether to include quizzes, chats, the exam date and the sources. Sources are off by default, since most textbooks aren't yours to hand out; that choice covers web links too, and the sheet lists them before anything is published. Page references always come along. Turn on **Works without AI** and the course's Find what you know questions go in with their answers, so a friend with no AI connected is still placed; if the course has none yet, the sheet offers to write them. A published link also shows as a QR code for a phone to scan. Your own progress never leaves your machine.

Whoever opens the link presses **Open in CRAM**, sees what's in it, and picks **Take it as it is** (no AI at all) or **Edit it for me** (Find what you know first, so the plan fits them), with the map and cards and fresh progress either way. Links in a shared course are listed there too, and agents only open them once you allow it. When you fix a card or add a unit and publish an update, they get a banner and can apply it. Their reviews and checkpoint results stay, any card they edited keeps their version, and a unit you removed stays on their side if they'd already started it. The format and merge rules are in [`docs/sharing.md`](docs/sharing.md).

### Friends, if you want them

You never need an account. CRAM offers one once, with *Use without an account* right beside it, and doesn't ask again; after that, signing in sits in the header of your profile, beside *Edit profile*. If you do sign in, it's a short code you type at `cram.songseeker.cc/link` on any device, so it works the same in the desktop app and on your phone. Then you get a profile with the courses you choose to show, friends, and courses sent straight to them with a note only they see. What friends send lands in the bell's inbox on Home and in the course sidebar, beside cards ready to review, updates to courses you added from a link, friend requests and exams in the next three days. Nobody can find you by your email unless you turn that on; friends add each other with an invite code instead. You can block anyone, go offline any time, and delete the online account in one step, keeping everything on your computer. The service's privacy page lists what it keeps in plain words. Accounts aren't switched on at cram.songseeker.cc yet ([`share/DEPLOY.md`](share/DEPLOY.md)); until then CRAM says so and offers a profile kept on this computer.

### On your phone

<table>
  <tr>
    <td width="25%" valign="top"><img src="docs/screenshots/review-phone-v3.jpg" alt="The multiple-choice review card on a phone, flipped: Your pick marked on 2xy + cos y, Right answer on 2xy, the Why line, and Again, Good, Hard and Easy below"></td>
    <td width="25%" valign="top"><img src="docs/screenshots/exam-phone-v3.jpg" alt="Exam prep on a phone: the road of topics winding down the screen from Vectors and space to you on Partial derivatives, with 30% ready now in the bottom right corner above the tab bar"></td>
    <td width="25%" valign="top"><img src="docs/screenshots/unit-phone-v3.jpg" alt="The Functions of several variables unit on a phone: the level chip, Review 1 card and More, the summary, Goals with one shaky and one new, the Notes and Cards pills and Generate notes"></td>
    <td width="25%" valign="top"><img src="docs/screenshots/results-phone-v3.jpg" alt="Checkpoint results on a phone: 33% against an 80% pass mark, Not yet, Learn what you missed with the tutor, and the unit's level staircase"></td>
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

Each chat runs as an `omp --mode rpc` child process with a system prompt for its role and CRAM's tools registered as host tools. Nothing from your own omp setup comes along (no MCP servers, custom tools or memory): a chat gets file reading and web search, and a background writer only file reading, besides CRAM's own tools.

| Role | Does | Tools |
| --- | --- | --- |
| Builder | Reads the sources, designs units and prerequisites, seeds cards | `course_overview` `create_units` `link_prereqs` `update_unit` `add_link` `add_cards` … |
| Tutor | Teaches one unit: probe, predict, check, explain back, worked examples | `unit_detail` `learner_profile` `ask_learner` `new_question` `add_cards` `update_card` `make_quiz` … |
| Guide | Answers anything about the course and can change anything; every branch is a Guide | all of the above |
| Quiz writer | Plans an Auto quiz (one point per distinct thing to test), then writes questions against the objectives and your sources, of the kinds the course's question types allow | `plan_questions` `submit_questions` |
| Priming writer | Writes the Find what you know questions, three per unit | `submit_priming_questions` |
| Notes writer | Writes a unit's notes from the pages it cites, one part per objective, each claim cited to its page; a checker confirms every quote is on that page | `submit_notes` |
| Question maker, Solver | Writes a twin, a harder one, a combined or an exam-style question; the solver answers it blind, and it's kept only when they agree | `submit_question` `submit_solution` |
| Voice reader | Reads 18 sample pages of a textbook and writes its voice card | `submit_voice` |
| Grader | Scores explanations and problems against a model answer | `submit_grade` |
| Hearer | Picks the course name and the exam out of what you said on New course's first step | `submit_heard` |

`ask_learner` puts a question card in the chat and waits for your answer, so a lesson feels like a conversation rather than a lecture. Branching uses omp's own session fork, so a branch really does start from the parent's exact history. At most three chat processes run at once (laptops have finite memory); idle ones close and resume from their session file when you come back.

Agents draw instead of describing. Anywhere they write Markdown (chat replies, lesson cards, questions, cards) a ```` ```figure ```` block of JSON becomes a real figure in CRAM's look: function plots, tangents and secants, shaded areas, vectors and geometry, number lines, with KaTeX labels, a readout of the curve under your pointer, and sliders you drag to watch something change (a secant turning into the tangent as h shrinks). The server checks every figure an agent sends through a tool and hands a bad one back naming the item and the problem, so what reaches you draws. Flows and sequences stay ```` ```mermaid ````, in the same palette.

<img src="docs/screenshots/figure-v3.jpg" width="100%" alt="The dock at full screen on a tutor chat called Derivatives as slopes. Under the question Why is the derivative the slope of the tangent line?, the tutor takes f(x) = x² at x = 1 and draws it: the parabola in coral, a dashed tangent labelled tangent, slope 2, a blue secant labelled slope 2 + h through x = 1 and x = 2, and a slider for h at 1.00. Under the figure: As h → 0 the secant turns into the tangent, and its slope 2 + h into f′(1) = 2. A Lesson card begins below it, The derivative is the slope of the tangent, with the limit definition numbered (1).">

Agents are optional. Until you connect an AI, CRAM says so in one calm line with a button to do it, and you can still build the map and write cards by hand, review and follow the plan; New course starts at the name. Quiz writing, tutoring, Find what you know questions and grading explanations are the parts that need an agent.

The prompts are plain Markdown in [`crates/cram-server/prompts/`](crates/cram-server/prompts/). Edit them and rebuild.

<br>

## Run it

CRAM runs on your own computer, either as a desktop app or as a small server you open in the browser. Both keep their library in the same place (`~/.local/share/cram`), so you can switch between them. The agents run on [oh-my-pi](https://github.com/can1357/oh-my-pi) (omp), which the downloads below bring with them, and use the accounts it already has; with none, CRAM asks for an API key the first time you open it. On Windows, start with [Install on Windows](#install-on-windows).

### Desktop app

- **Nix:** `nix run github:nunera/cram#cram-desktop`. Install omp yourself; the app uses the one on your `PATH`.
- **Windows installer, AppImage or .deb:** from [Download](#download). They include omp (MIT licensed), and an `omp` on your `PATH` takes precedence. On NixOS, use the Nix line above instead.
- **From source:** with the Tauri CLI (`cargo install tauri-cli --version '^2' --locked`) and the [Tauri dependencies](https://v2.tauri.app/start/prerequisites/) for your system, or inside `nix develop`:

  ```bash
  cd apps/desktop
  cargo tauri build          # builds the UI first; the installer, or AppImage and .deb, land in target/release/bundle/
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

New course's first step, "Tell CRAM about this course", listens to you, and so does the mic under Send in every chat's message box (the dock and the Cat tutor): tap it, talk, and the words appear in the box; tap again to stop. Chrome and Safari hear you with their own speech recognition. Firefox, the desktop app and Chromium builds without Google's speech service record the mic instead, and the CRAM server turns it into words with [whisper.cpp](https://github.com/ggml-org/whisper.cpp) on your computer, a few seconds at a time so the words show up as you talk.

1. Install whisper.cpp and ffmpeg. CRAM's Nix packages (`cram` and `cram-desktop`) bring both. Elsewhere use `nixpkgs#whisper-cpp nixpkgs#ffmpeg`, `brew install whisper-cpp ffmpeg`, or your distribution's ffmpeg with a [whisper.cpp build](https://github.com/ggml-org/whisper.cpp). On Windows run `winget install Gyan.FFmpeg`, unzip `whisper-bin-x64.zip` from a [whisper.cpp release](https://github.com/ggml-org/whisper.cpp/releases), set `WHISPER_BIN` to the `whisper-cli.exe` in it, and restart CRAM. CRAM runs `whisper-cli` and `ffmpeg` from your `PATH`, or `WHISPER_BIN` and `FFMPEG_BIN`.
2. The first time you tap the mic, CRAM downloads the speech model `ggml-base.en.bin` (148 MB, English) into `models/` in the data folder and shows its progress. `CRAM_WHISPER_MODEL` picks another: a model name such as `small` (any language) or `medium.en`, downloaded the same way, or the absolute path of a model you already have.

Without them New course and the mic say what to install, and you type instead.

### Unit notes from your PDFs

A unit's **Generate notes** reads every page the unit cites in your PDF books and checks the notes against those pages (see [docs/notes.md](docs/notes.md)). CRAM reads PDF pages with poppler's `pdftotext`, and a PDF's own page labels with `qpdf` if it is there; CRAM's Nix packages bring both. Elsewhere use `nixpkgs#poppler-utils nixpkgs#qpdf` or `brew install poppler qpdf`; on Windows, `winget install oschwartz10612.Poppler QPDF.QPDF`, set `QPDF_BIN` to `C:\Program Files\qpdf\bin\qpdf.exe` and restart CRAM (building it yourself did both). `PDFTOTEXT_BIN` and `QPDF_BIN` point at other copies. Without `pdftotext`, notes are written without page checks and the unit page says so.

**Voice** on a PDF book's row on Sources has CRAM read 18 sample pages of it and write a short card (its symbols, how its worked examples are laid out, its tone, its names for rules) that the tutor, notes and quizzes follow, each behind a switch in Settings › Voice, where the card can also be edited (see [docs/voice.md](docs/voice.md)).

### Cat tutor voices

The Cat tutor (the easter egg: type `meow`) talks in one of three ways, switched in its stage's bar: **Voice** (the default), **Meows** (cat chatter made in the browser, no files needed) or **Off**. Voice is [Piper](https://github.com/rhasspy/piper), run by the CRAM server so it sounds the same in the browser, the desktop app and on your phone. Without Piper the cat uses the browser's own voice, and where there is none it writes in silence.

1. Install Piper: on NixOS `nixpkgs#piper-tts` (`environment.systemPackages = [ pkgs.piper-tts ];`), elsewhere `pipx install piper-tts` or a [release build](https://github.com/rhasspy/piper/releases). CRAM runs `piper` from your `PATH`, or `PIPER_BIN`.
2. Download a voice, both its `.onnx` and its `.onnx.json`, from [rhasspy/piper-voices](https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_US) (`en_US-amy-medium` or `en_US-lessac-medium` are good) into `voices/` in the data folder, `~/.local/share/cram/voices/`. CRAM uses the first one there by name, or the `.onnx` that `CRAM_VOICE` names.
3. No restart needed: each message asks for Piper anew, and the bar shows `Voice: Piper` once it speaks.

<p align="center">
  <img src="docs/screenshots/cat-v3.jpg" width="60%" alt="The Cat tutor's stage on the Partial derivatives chat: a ginger cat in black glasses lounging on an open book in front of a whiteboard, where the tutor's messages are written out by hand with the limit formula for f sub x. On the right is the same pinned question as in the dock, and the bar at the top has Meows, Voice and Off.">
</p>
<p align="center"><sub>Same tutor and the same questions, with a whiteboard and a cat in glasses.</sub></p>

<br>

## Reference

The core is Rust (axum, SQLite) and the app is Svelte 5 with SvelteKit 3. Agents run on [oh-my-pi](https://github.com/can1357/oh-my-pi) over its RPC mode, and [FSRS-7](https://open-spaced-repetition.github.io/ts-fsrs/guide/model/fsrs-7) schedules the reviews.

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

`http://127.0.0.1:5173/?fixture=1` runs the UI on a built-in demo course without the server. It's marked *Demo data* on screen and isn't part of production builds. The README's screenshots are taken on it; `bun docs/screenshots/share-page.ts` serves the share service's real share page for the same demo course.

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
| Effort | Normal (Low and Medium think less, Extra high and Max longer) |

All of these are per course, in Settings.

</details>
