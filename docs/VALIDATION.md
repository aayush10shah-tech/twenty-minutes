# Is the answer right?

Made by `npm run validate`. Every lunch here is made up. No real school was counted for these checks.

## 1. The line simulator against textbook formulas

Average wait in seconds over 2 to 12 million people, with 10 seconds of work each. The formulas are Erlang C (random service) and M/D/1 (everyone takes the same time). Largest difference: **1.9%**.

| Registers | How busy | Formula | Simulator | Difference |
| --- | --- | --- | --- | --- |
| 1 | 50% | 10.00 | 10.03 | 0.3% |
| 1 | 70% | 23.33 | 23.41 | 0.3% |
| 1 | 85% | 56.67 | 56.24 | -0.8% |
| 1 | 95% | 190.00 | 190.03 | 0% |
| 2 | 50% | 3.33 | 3.33 | -0.1% |
| 2 | 70% | 9.61 | 9.58 | -0.3% |
| 2 | 85% | 26.04 | 26.13 | 0.4% |
| 2 | 95% | 92.56 | 92.47 | -0.1% |
| 3 | 50% | 1.58 | 1.58 | -0.1% |
| 3 | 70% | 5.47 | 5.49 | 0.4% |
| 3 | 85% | 16.23 | 16.07 | -1% |
| 3 | 95% | 60.47 | 61.59 | 1.9% |
| 1, same time for everyone | 80% | 20.00 | 19.95 | -0.2% |

## 2. The whole app against lunches with a known answer

200 made-up lunches: 1 to 4 registers, 25 to 45 minutes, 7 to 18 seconds per student, random crowds. Lunches where more than 90% or fewer than 10% of the students got 20 minutes were thrown out, because those are easy to predict. The app saw only what a person with a phone would have written down: 3 in 100 trays missed, and a look at the line once a minute that is 15% off and rounded to the choices on the pad. Then each fix was applied to the real crowd, and the app's prediction was compared with that.

The numbers are percentage points of students who get 20 minutes.

| What was predicted | Typical error | 9 in 10 were within | Leans |
| --- | --- | --- | --- |
| Today, straight from the taps | 0.3 | 0.9 | 0 |
| Today, replayed by the simulator | 0.9 | 3.3 | +0.2 |
| 5 more minutes of lunch | 0.7 | 2.1 | +0.2 |
| 10 more minutes of lunch | 0 | 1.5 | +0.2 |
| Two more registers | 1.2 | 3.4 | -0.2 |
| One more register | 1.1 | 3.1 | +0.1 |
| Two waves, 10 minutes apart | 1.8 | 6.1 | -1.5 |
| Grab-and-go for 1 in 4 | 1.1 | 3 | -0.2 |
| 2 seconds faster checkout | 1.2 | 3.3 | 0 |

- One more register, two waves, grab-and-go or a faster checkout: which helps most? The app's first choice really was the best of the four in **92%** of the lunches, and the best or within 3 points of it in **100%**.
- The typical error in the middle waiting time was **18 seconds**.

## 3. How careful does the counting have to be?

The error that 9 in 10 lunches stay under, in percentage points.

| Counting | Share with 20 minutes today | Prediction for one more register |
| --- | --- | --- |
| Perfect counting | 0 | 2.7 |
| 3 in 100 trays missed, guesses 15% off | 1.1 | 3.1 |
| 10 in 100 trays missed, guesses 15% off | 1.8 | 3.2 |
| 20 in 100 trays missed, guesses 15% off | 3 | 2.9 |
| 3 in 100 trays missed, guesses 30% off | 0.9 | 5.3 |
| 3 in 100 trays missed, guesses 50% off | 0.9 | 13.8 |

Missed trays barely move today's number, because the trays that were caught still show the pace. Wild guesses at the line leave today's number alone and spoil the prediction. So look at the line properly, once a minute.

## What this does not show

The made-up crowds follow the same rules the app assumes: one shared line, first come, first served, nobody gives up. A real cafeteria can break those rules. The checks show the arithmetic is right. They do not show that any particular cafeteria behaves this way.
