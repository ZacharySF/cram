# Textbook voice

A course can take on one of its books' way of writing. Turn on **Voice** on a PDF book's row on Sources, and CRAM reads
sample pages of it and writes a short **voice card**: the book's symbols and notation, how its worked examples are laid
out, its tone, and its names for rules and theorems. The tutor, the notes writer and the quiz writers follow the card,
each behind its own switch. The card is in **Settings › Voice**, where it can be read, fixed, rewritten or turned off.

Code: `crates/cram-core/src/voice.rs` (which pages are read, where the card goes), `crates/cram-server/src/voice.rs`
(the writer job and routes), `crates/cram-server/prompts/voice_writer.md`, `web/src/lib/components/voice/` (the chip's
logic and Settings › Voice) and the Sources page. Storage: migration 035 (`course_voice`). Local, never shared: a card
comes from the learner's own copy of a book, so it stays on this computer like a source's priority and comment.

## Which books

Voice is offered on books only: PDFs whose page map has text and 100 pages or more, and that aren't a syllabus or a
past exam (`cram_core::voice::lends_voice`; `CourseVoice.books` lists them). A handout, an exam or a syllabus has no
book voice to lend, and a PDF not mapped yet gets its Voice button once it is (the page-map sweep sends
`VoiceChanged`). The voice's own book always shows its state, so it can be turned off.

## Writing a card

1. The book's page map (`docs/notes.md` § "Page map") gives every page's text and where its sections start.
2. CRAM picks 18 pages of prose (at least 400 characters of text; figures, chapter titles and blank pages are passed
   over): nine sections spread from the first to the last, each one's opening page (where its notation and names come
   in) and one from its middle (where its worked examples are). A book with fewer sections fills the rest evenly over
   its body. Front matter before the first section and back matter after the last (answers, the index) are left out.
   A book without sections is sampled evenly across its pages; one with 18 pages of prose or fewer gives them all; a
   scan has no text to read and fails with that reason.
3. The writer gets those pages' text, each headed with its PDF page, printed page and section, and may `read` the PDF
   where formulas came out garbled. It answers with `submit_voice`: plain text in four parts (Symbols, Worked examples,
   Tone, Names for rules), under 250 words, describing the manner without copying passages. A card missing a part, or
   empty, or past 3,000 characters, goes back to it (two chances).

One writer per course at a time. Its status is stored: **writing**, **ready**, or **failed** with the reason; a write
cut off by closing CRAM is failed at the next start. **Rewrite** keeps the card in use until the new one lands, and a
failed rewrite keeps it. Turning Voice on for another book asks first, then replaces the card (the old one goes at
once). Removing the book turns Voice off.

## Editing and switches

The card is a plain text field (at most 3,000 characters, not empty); its edit is saved with **Save card** and is what
every agent gets from then on, until a Rewrite. Three switches, all on at first, say where it is followed:

| Switch | Who follows it | How |
|---|---|---|
| Tutor | Tutor and guide chats (both teach) | A "The book's voice" section at the end of the system prompt, written at every spawn |
| Notes | The notes writer | The same section in its message, beside the unit's pages (the Summary is shortened from those notes) |
| Quizzes | The quiz writer and the question maker ("New one like this", twins of misses) | The same section at the end of the system prompt |

The section says the card changes wording, layout and symbols only: how the learner learns (their study recipe and
rules) still decides the teaching order, what comes first, how much at once and when to ask, and a plain request in the
moment beats both. Settings › Voice says the same in one line under the card.

## API

| Route | Does |
|---|---|
| GET `/courses/:id/voice` | → `CourseVoice`: the book, status (`off` / `writing` / `ready` / `failed` with `error`), the card, the pages read, the three switches, and the course's `books` that could lend their voice |
| POST `/courses/:id/voice` | `VoiceStart { sourceId }`: turn Voice on from that book of the course, or rewrite → `CourseVoice` (Writing; `VoiceChanged` when done). 400 for a source that isn't one of the course's books (or isn't mapped yet), 409 while a card is being written, 503 without omp |
| PATCH `/courses/:id/voice` | `VoicePatch` (card, tutor, notes, quizzes; a field left out stays) → `CourseVoice`. 400 while Voice is off or for an empty or too long card, 409 for a card edit while one is being written |
| DELETE `/courses/:id/voice` | Voice off: the card goes → `CourseVoice` (`off`) |
