---
name: new-lesson
description: Make a new interactive lesson for Lenticular, or change one - about a Cloudflare product, a mistake, or an incident that really happened to somebody's team. Use it when a person wants to teach something with the simulator, or to contribute a lesson.
argument-hint: "[what it should teach, or what happened]"
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/../../../bin/lenticular.mjs" *), Bash(node tools/try.mjs *), Bash(node --test *), Read, Grep, Glob
---

A lesson about: $ARGUMENTS

A good lesson here lets somebody **feel** a problem before it has a name, **fix** it with real code or real settings, see what it **costs**, and **break** it once more, so that they know where the idea ends. About eight minutes, three to five steps, one idea. If you need the word “also”, it is two lessons.

The best ones begin with something that really happened. If this is about an incident of their team, ask what people saw first, what everybody believed, and what it was. The wrong belief is the heart of the lesson: let the learner have it as well, and let the planet disagree.

How a lesson is written, with all the fields and what the numbers may be: `${CLAUDE_SKILL_DIR}/../../../docs/lessons.md`. Read two that are close to yours, for example `lessons/objects/` for code and `lessons/rules/` for settings, before you write.

What makes the difference:

- **All numbers come out of the run.** If the text says “three seconds”, the run says it, and `after` puts it into the sentence. Then the lesson is still true when a price changes.
- **The goal can be reached in more than one way**, and is measured by what happens, not by what the code looks like. Try to reach it with a trick that you would not want. If that works, the goal is wrong.
- **The solution is what you would write at work.** Somebody will copy it.
- **It would also work for real.** `tools/real/` gives the code to Cloudflare's own runtime, to Wrangler and to Terraform.
- People have names and reasons. Short sentences, plain words. A new word is explained where it appears, or it is in `src/content/glossary.js`.
- What is simplified is said, in the lesson or in `src/content/honest.js`.

`node tools/try.mjs <lesson>` plays all steps in the terminal, before and after the solution. `LESSON=<lesson> node --test test/lessons-1.test.mjs` checks what can be checked: the beginning does not reach the goal, the solution does, every knob runs, and every marked word and number has an explanation and a source.

A lesson only for their own team can stay in their copy of the repository. For the public one, `CONTRIBUTING.md` says what else is needed.
