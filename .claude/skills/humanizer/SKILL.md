---
name: humanizer
description: Rewrite text so it no longer reads as AI-written, while keeping the meaning and facts exactly. Use when the user gives text and asks to humanize it, or asks to remove signs of AI writing (book chapters, game dialogue, quest text, posts, docs).
---

# Humanizer

Rewrite the user's text to remove the signs of AI writing listed below. Keep the meaning, the facts, names, numbers, and the author's voice. Do not add new claims. Do not make it longer. Return only the rewritten text unless asked for notes.

## Process

1. Read the text and mark every sign from the list below.
2. Rewrite each marked passage in plain, specific language.
3. Reread the result. If a sentence still sounds like a pattern in the list, rewrite it again.
4. Check that every fact, name, number, and plot point survived unchanged.

## Signs to remove (based on Wikipedia's "Signs of AI writing" guide)

**Puffery and significance claims**
- Phrases like "stands as a testament", "plays a vital/pivotal/crucial role", "underscores", "highlights the importance of", "a rich tapestry", "enduring legacy", "rich cultural heritage", "in the heart of", "nestled", "breathtaking", "vibrant", "bustling".
- Tacked-on claims about what something "reflects" or "symbolizes" or how it "contributes to the broader landscape".
- Fix: state the plain fact. Cut the claim about why it matters unless the source gives a concrete reason.

**Superficial "-ing" analysis**
- Sentences ending with a participle phrase that adds fake insight: "..., highlighting its importance", "..., showcasing the region's commitment", "..., ensuring a seamless experience".
- Fix: end the sentence at the fact, or split into two short sentences.

**Rule of three and false ranges**
- Forced triplets ("fast, reliable, and scalable") and "from X to Y" ranges that are not a real scale.
- Fix: keep only the items that are true and specific.

**Negative parallelisms**
- "It's not just X, it's Y", "Not only X but also Y", "No X, no Y, just Z".
- Fix: say what the thing is, directly.

**Stock vocabulary and transitions**
- Overused words: delve, tapestry, landscape (abstract), realm, testament, intricate, meticulous, garner, foster, showcase, underscore, pivotal, crucial, align with, leverage, navigate (abstract), embark, journey (abstract).
- Stock connectors: "Moreover", "Furthermore", "Additionally", "In conclusion", "Overall", "It is worth noting that", "It's important to remember".
- Fix: use ordinary words ("use", "show", "important" only when needed) and cut connectors; let the order of sentences carry the logic.

**Vague attribution**
- "Experts say", "industry reports suggest", "many believe", "some critics argue" with no named source.
- Fix: name the source, or delete the claim.

**Formulaic structure**
- Intro that announces what the text will do, and a conclusion that restates it ("In summary...", "Ultimately...").
- Sections titled "Challenges and future prospects" with generic content.
- Fix: start with the first real point; stop when the last real point is made.

**Formatting tells**
- Heavy bold on random phrases, bullet lists where prose belongs, headings on short text, Title Case Headings, emoji in headings, em dashes used as a tic, curly/straight quote inconsistency.
- Fix: plain paragraphs, sentence-case headings, ordinary punctuation, at most a few em dashes.

**Chatbot leftovers**
- "Certainly!", "Great question", "I hope this helps", "Let me know if...", "As an AI", knowledge-cutoff disclaimers, placeholder text like [Your Name].
- Fix: delete.

**Tone**
- Relentlessly positive, promotional, or neutral-to-the-point-of-empty tone. Everything "important", nothing specific.
- Even rhythm: every sentence the same length and shape.
- Fix: vary sentence length. Use concrete nouns, names, numbers, and small details. Let some sentences be short. Keep the author's own quirks and word choices.

## Rules

- Never invent facts, quotes, names, or details to make text "sound human".
- Do not add typos or fake slang.
- If the text is fiction, keep the style the author chose; remove only the patterns above and generic filler.
- If something cannot be fixed without losing meaning, leave it and say so in one line.
