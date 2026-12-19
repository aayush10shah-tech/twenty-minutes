# Twenty Minutes

**The bell schedule says how long lunch is. It doesn't say how long anyone gets to eat.**

Twenty Minutes turns a phone into a lunch line counter. One person stands near the registers and taps once for every tray. After the bell, the app shows how many students had 20 minutes to sit and eat, tests fixes on that same lunch, and prints a one-page brief for the principal.

**Try it: https://aayush10shah-tech.github.io/twenty-minutes/** (the [sample day](https://aayush10shah-tech.github.io/twenty-minutes/#/seat/sample) needs no counting)

**Watch the demo (2:18): https://youtu.be/6ArolXa38SA**

![The sample day: 61 of 176 students got 20 minutes](docs/screenshots/02-time-to-eat.png)

Built for [Cosmo Hacks 2026](https://cosmohacks.devpost.com/), Middle/High School division. Theme: Tech for Student & Community Life.

## The problem

The CDC says schools should give students at least 20 minutes to eat once they are sitting down with their meal, and that waiting in line doesn't count. About half of US school districts have no such rule or recommendation ([CDC](https://www.cdc.gov/school-nutrition/school-meals/time-for-lunch.html)).

It matters for what gets eaten. In a study of 1,001 students in grades 3 to 8, those with less than 20 minutes ate 13% less of their entrée, 12% less of their vegetables and 10% less of their milk than students with at least 25 minutes ([Cohen et al., 2016](https://doi.org/10.1016/j.jand.2015.07.019)).

**Who it is for:** students, student councils and parents who think lunch is too short and need numbers to show it, and principals who have to decide what to do about it.

## What works

| Screen | What it does |
| --- | --- |
| **Count** | A tray-sized button for every tray, and a pad for "about how many are in line?" once a minute. Shows how many minutes the next student will get. Works offline, survives a reload, keeps the screen on, has undo. |
| **Time to eat** | Draws every student as one line: gray while waiting, blue with 20 minutes or more to eat, red with less. Warns when the numbers don't add up. |
| **Fixes** | Replays the counted lunch 400 times with each change in place: more registers, a longer lunch, two waves, a grab-and-go table, faster checkout, or your own mix. Says what it takes to get 9 in 10 students to 20 minutes. |
| **Brief** | One printed page with the finding, the chart, the fixes, the method, its limits and the sources. Also copies as text for an email. |
| **Practice** | A one-minute pretend line that scores your counting, so you can try it at a desk. |

It counts trays, not people. No names, photos, sound or account, and nothing leaves the phone. A content security policy stops the page from loading anything from another site or sending anything to one.

## How it works

1. **Time to eat** is subtraction: the lunch, minus when the tray came out, minus the walk to a seat and the clean-up.
2. **Waiting time** has to be worked out, because nobody taps when a student joins the line. At each look at the line, the number who have joined so far is the trays already out plus the people still waiting. Guesses are noisy and that number can only grow, so the app fits the closest never-decreasing curve (isotonic regression), trusting small guesses more than big ones. First come, first served: the fifth tray belongs to the fifth person who joined.
3. **Speed** comes from the gaps between trays, only while the next person was already waiting.
4. **Fixes** are tested with a queue simulation in a web worker. Each replay draws the crowd and the checkout times again from the count. Every fix sees the same crowds, so differences come from the fix and not from luck.

[docs/EXPLAIN_THE_CODE.md](docs/EXPLAIN_THE_CODE.md) walks through every file in plain language.

## Is the answer right?

Full tables: [docs/VALIDATION.md](docs/VALIDATION.md), made by `npm run validate`.

- **Against textbook formulas.** The simulator's average waits match the Erlang C and M/D/1 formulas within 1.9%.
- **Against lunches with a known answer.** 200 made-up lunches were counted the way a person would, with missed trays and rough guesses. The app's prediction for one more register was typically 1.1 points off, and within 3.1 points in 9 of 10 lunches. Its weakest prediction, two waves, was within 6.1 points in 9 of 10.
- **In a real browser.** `npm run e2e` counts a whole 30-minute lunch with a reload in the middle, prints the brief, goes offline, and runs accessibility rules on every screen.

These checks use made-up lunches. **No real cafeteria has been counted yet**, so they show that the arithmetic is right, not that any one cafeteria behaves this way.

## Limits

- One count is one day. Count a few before asking for something expensive.
- It assumes one shared line, first come, first served, where nobody gives up.
- It only sees students who buy lunch.
- A grab-and-go lunch is taken to be half the work of a full tray. That is a guess.
- 20 minutes is a recommendation, not a law, and the study found a link with eating less, not proof of the cause.

## Run it

Needs Node 20 or newer, and Chrome for the browser checks.

```
npm ci
npm run dev        # work on it
npm test           # unit tests
npm run build      # the finished site, in dist/
npm run e2e        # use the finished site in a real browser
npm run validate   # redo the accuracy checks (about a minute)
```

TypeScript, React and Vite. The app has no server and no other runtime libraries.

## How AI was used

This project was made by Aayush Shah with the assistance of Claude Code. Claude was used to propose the idea, write the code and test features, and draft the write-up and demo video. The app itself uses no AI.

## Credits

- Made new for Cosmo Hacks, starting December 19, 2026. The publishing workflow and TypeScript settings were copied from an earlier project, [receipts](https://github.com/aayush10shah-tech/receipts), and the video scripts from [dead-heat](https://github.com/aayush10shah-tech/dead-heat). Everything in `src/` is new.
- Typefaces: [League Gothic](https://www.theleagueofmoveabletype.com/league-gothic) and [Atkinson Hyperlegible](https://www.brailleinstitute.org/freefont/), both under the SIL Open Font License, packaged by Fontsource.
- Method: queueing theory (Erlang C), isotonic regression by pool adjacent violators, and the mulberry32 random generator.

MIT license.
