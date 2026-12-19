# The code in plain language

The path of one lunch through the app, file by file. Read the engine first: it is about 650 lines and holds every idea.

## The engine (`src/engine/`)

No screens here, only arithmetic. Everything is in seconds after the first bell.

### `types.ts`: what a count is
A `Count` is the setup (length of lunch, registers open, minutes to walk and clean up), a list of times when a tray came out, and a list of looks at the line. Nothing else is ever stored. `GUESSES` are the numbers on the "how many in line?" pad. They get coarser as they grow, because nobody can tell 80 people from 90.

### `rebuild.ts`: from taps to students
**Time to eat.** `seatTime` is `lunch − walk − clean-up − when the tray came out`. `lastTray` turns that around: the latest moment a tray can come out and still leave 20 minutes. In a 30-minute lunch with 1 minute to walk and 2 to clean up, it is 7:00.

**When did each student join the line?** Nobody taps that. But at each look, *joined so far = trays out + people still waiting*. Example: at 3:00, 20 trays are out and the line looks like 40 people, so 60 have joined.

The guesses are rough, so that total can wobble: 60, then 75, then 71. People cannot un-join, so 75 and 71 cannot both be right. `neverDecreasing` merges them into their average, weighted by how much each guess can be trusted. This is called *pool adjacent violators*. A guess about 3 people weighs more than a guess about 110.

Between two looks, the new people are spread out evenly. Then *first come, first served*: tray number 5 belongs to person number 5. The wait is the gap between the two times.

**How fast is a register?** With two registers working, two trays come out in the time one register serves one student. So the time from tray 1 to tray 3 is one sample, tray 2 to tray 4 the next. A sample only counts if the next person was already waiting. Otherwise the gap means an empty line, not a slow register.

**Warnings.** `findNotes` looks for numbers that cannot be true together: a line that shrank by 60 while 6 trays came out, or no tray for two minutes while people waited. Fewer than 30 trays means no percentage in the brief.

### `simulate.ts`: trying a fix
`serve` is the whole queue, in a few lines. Each person goes to the register that is free soonest. They start when they arrive or when it is free, whichever is later.

`oneLunch` plays one day. Every counted student shows up 0, 1, 2 or more times, once on average, and up to 30 seconds earlier or later. That gives the ups and downs of a normal week. Register times are drawn from the counted ones. Then the fix is applied:

- more registers: `serve` gets more of them
- a longer lunch: the last bell moves
- two waves: half the students join later, and *their* bells move too
- grab-and-go: some students go to their own table, at half the work
- faster checkout: seconds come off every register time

`tryFix` plays 400 days and reports the middle one, plus the range that 8 days in 10 fall into. Every person uses up four random numbers whether a fix needs them or not. That keeps the crowds identical, so two fixes are always compared on the same 400 days.

`whatItTakes` searches for the smallest fix that gets 9 in 10 students to 20 minutes. More registers never hurt, so it can halve the search range each time. A grab-and-go table *can* hurt when everyone uses it, so there every size is tried.

### `brief.ts`: the words for the principal
Plain functions that return sentences, so tests can check them. Research claims carry the number of their source. Fixes are called predictions.

### `pretend.ts` and `practice.ts`: made-up lunches
`pretendLunch` makes a lunch where everything is known. `watch` turns it into what a person with a phone would have written down: some trays missed, every look a guess. The sample day and the accuracy checks use these. `practice.ts` makes the one-minute practice line and matches taps to trays.

### `numbers.ts`
A random generator that gives the same numbers for the same seed, so every phone shows the same answer. Also medians and the 7:05 clock format.

## Around the engine

- `store.ts` saves to the phone after every tap. A count from a file is checked field by field, because a file can contain anything. `finish` ends a forgotten count at its last tap.
- `worker.ts` and `replay.ts` run the simulation in a second thread, so the page never freezes.
- `App.tsx` picks the screen from the address, such as `#/fix/sample`.
- `screens/` has one file per screen. `ui/LunchChart.tsx` draws the chart: one thin line per student.
- `styles.css` is the cafeteria: letterboard, speckled floor, trays. Blue and red were tested for color blindness, and the chart never relies on color alone.
- `vite.config.ts` adds two things to the finished page: a policy that blocks every other site, and a service worker that keeps the app on the phone for bad cafeteria Wi-Fi.

## The checks

- `tests/`: unit tests. Ones worth knowing: the queue against a textbook formula, "more registers never make it worse", and "nobody is served before they joined" for wild guesses.
- `scripts/validate.ts`: 200 made-up lunches. The app sees only the taps, predicts each fix, and the prediction is compared with what happens to that same crowd.
- `scripts/e2e.mjs`: uses the finished site in Chrome, including a full 30-minute lunch on a fake clock.

## Questions a judge might ask

**Why not count people with the camera?** Filming students at lunch is a privacy problem, and a tap is enough.

**Why is the line length only a guess?** Today's result doesn't need it. The predictions do, and the checks show that guesses 15% off are good enough while guesses 50% off are not.

**Why does one more register help less than 10 more minutes?** Nearly everyone joins in the first few minutes, so the line is long from the start. Another register shortens it. Ten more minutes moves the deadline for everyone at once.

**What would change with a real cafeteria?** Students may switch lines, give up, or save places. The app assumes none of that. Comparing "today, replayed" with the count shows when the model fits badly.

**Why does staggering move the bell too?** Without a later end, the second wave would just lose time. The same trays would come out at the same pace.
