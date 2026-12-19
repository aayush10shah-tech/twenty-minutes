**Division:** Middle/High School. **Team:** Aayush Shah (solo). **Theme:** Tech for Student & Community Life.

**[Try the sample day](https://aayush10shah-tech.github.io/twenty-minutes/#/seat/sample)** (nothing to install or count) or **[practice counting for a minute](https://aayush10shah-tech.github.io/twenty-minutes/#/practice)**.

## The problem

The bell schedule says how long lunch is. It doesn't say how long anyone gets to eat.

The CDC recommends at least 20 minutes to eat once students are sitting down with their meal. Waiting in line doesn't count. About half of US school districts have no such rule or recommendation. [1]

Time changes what gets eaten. In a study of 1,001 students in grades 3 to 8, those with less than 20 minutes ate 13% less of their entrée, 12% less of their vegetables and 10% less of their milk than students with at least 25 minutes. [2]

A student who thinks lunch is too short has a feeling. A principal needs a number.

## Who it is for

Students, student councils and parents who want to show how lunch really goes, and the principal who has to decide between another register, a new bell schedule, or nothing.

## What it does

1. **Count.** One person stands near the registers and taps once for every tray that comes out. Once a minute they look at the line and tap about how many people are in it. The board shows how many minutes the next student will get, and turns red below 20.
2. **Time to eat.** After the bell, every student becomes one line on a chart: gray while waiting, blue with 20 minutes or more to eat, red with less.
3. **Fixes.** The app replays that same lunch 400 times with a change in place: more registers, a longer lunch, two waves, a grab-and-go table, a faster checkout, or your own mix. It also says what it takes to get 9 in 10 students to 20 minutes.
4. **Brief.** One printed page for the principal, with the finding, the chart, the fixes, the sources and the limits.

There is also a one-minute **practice line** that scores your counting.

It counts trays, not people. No names, no photos, no account, and nothing leaves the phone. It works offline, because cafeteria Wi-Fi is bad, and a reload in the middle of a count loses nothing.

## How it was built

TypeScript, React and Vite, with no server and no other runtime libraries. The simulation runs in a web worker, the app is saved on the phone by a service worker, and the charts are plain SVG.

The interesting part is what nobody taps. The app never sees a student *join* the line, so it works it out:

- At every look at the line, *joined so far = trays out + people waiting*.
- Those looks are guesses, and the number who joined can only grow. So the app fits the closest never-decreasing curve (isotonic regression) and trusts small guesses more than big ones.
- First come, first served: the fifth tray belongs to the fifth person who joined.

The fixes run through a small queue simulator. Every fix is tried on exactly the same 400 crowds, so a difference comes from the fix and not from luck.

## Is the answer right?

- The simulator's waiting times match textbook formulas (Erlang C) within 1.9%.
- 200 made-up lunches were counted the way a person would, with missed trays and rough guesses, and the predictions were compared with what really happened to each crowd. One more register was typically 1.1 points off, and within 3.1 points in 9 of 10 lunches. Two waves was the weakest, within 6.1 points in 9 of 10.
- Unit tests, plus a browser test that counts a whole 30-minute lunch with a reload in the middle, prints the brief, goes offline and checks accessibility on every screen. All of it runs before every release.

**No real cafeteria has been counted yet.** These checks show that the arithmetic is right, not that any one cafeteria behaves this way. The sample day is made up and says so on every screen.

## What went wrong on the way

- **Guesses only pushed the numbers up.** The first version never let the count of arrivals go down, so every guess that was too high stayed in. Isotonic regression fixed that.
- **A warning cried wolf.** "People gave up" went off on an ordinary sample day. Now it compares the gap with how far apart two honest guesses can be.
- **The first accuracy test was too easy.** In most of the made-up lunches nearly everyone had 20 minutes anyway, so the predictions looked almost perfect. Easy lunches are now thrown out, and the errors in the report are from the hard ones.

## What's next

A real count, with the school's permission, over a few days. Then the best test there is: compare the prediction for a change with what happens after the school makes it.

## How AI was used

This project was made by Aayush Shah with the assistance of Claude Code. Claude was used to propose the idea, write the code and test features, and draft the write-up and demo video. The app itself uses no AI. [EXPLAIN_THE_CODE.md](https://github.com/aayush10shah-tech/twenty-minutes/blob/main/docs/EXPLAIN_THE_CODE.md) walks through every file in plain language.

Everything in the app is new for Cosmo Hacks; the first commit is from December 19, 2026. The publishing workflow, TypeScript settings and video scripts were adapted from two earlier projects, [receipts](https://github.com/aayush10shah-tech/receipts) and [dead-heat](https://github.com/aayush10shah-tech/dead-heat).

## Sources

1. CDC, [Making Time for Lunch](https://www.cdc.gov/school-nutrition/school-meals/time-for-lunch.html), updated July 23, 2024.
2. Cohen JFW et al., [Amount of Time to Eat Lunch Is Associated with Children's Selection and Consumption of School Meal Entrée, Fruits, Vegetables, and Milk](https://doi.org/10.1016/j.jand.2015.07.019), J Acad Nutr Diet, 2016. It found a link, not proof of the cause.

Typefaces: League Gothic and Atkinson Hyperlegible (SIL Open Font License). The music and sounds in the video were made in code.
