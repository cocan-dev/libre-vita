# Where the rules come from

Code: `js/engine.js`. Tests: `tests/engine.test.mjs`.
Rules marked **App rule** are design choices of this app, not findings from a study.

## Strength

| Rule | Source |
|---|---|
| Each exercise has a rep range, for example 10-12. | ACSM Position Stand, *Progression Models in Resistance Training for Healthy Adults* (2009): 8-12 reps for general strength, small increases when the person can do the work. |
| Reach the top of the range with the weight feeling not hard → add one small step (2.5 kg, 5 lb) and go back to the bottom of the range. This is "double progression". | ACSM 2009 (increase load about 2-10% once the target reps are met). |
| If reps are far above the range (3 or more over the top) and it did not feel hard → jump to a weight estimated from the Epley formula, never more than +15%, at least one step. | Epley estimate: 1RM = weight × (1 + reps / 30). The +15% cap is an **app rule** for safety. |
| Reps below the range once → keep the weight. Twice in a row → one step lighter. | **App rule.** |
| Pain → about 20% lighter next time. Pain twice in a row → suggest swapping the exercise. | **App rule**, deliberately cautious. |
| No planned "deload week". A lighter week (10% less) appears only when the last two workouts show many hard or painful sets. | Coleman et al., *PeerJ* 2024: a planned deload showed no benefit over continuing. The reactive rule is an **app rule**. |
| Third set is suggested after 6 sessions, if the last effort was not hard. | **App rule.** |
| "Rest 15 s longer" if reps drop by 3 or more from the first to the last set. | **App rule.** |
| Machines, seated and standing exercises only; nothing on the floor. | The person's own limits and a high body weight; supported by guidance on resistance training for people with obesity (EASO, *Obesity Reviews* 2021). |

## Cardio

| Rule | Source |
|---|---|
| Low-impact, daily, starts at 20 minutes. | EASO guidance (2021) and ACSM notes: low-impact, longer-duration activity is advised for severe obesity. |
| Checked once a week. If at least 6 of 7 days reached 90% of the target → add 5 minutes, up to 45, then hold. | **App rule** (gentle step so joints and habit can adapt). |

## Body numbers

- **Body fat estimate:** US Navy tape formula (waist, neck, height; hips too for women). It is an estimate and can be off by several points, especially at very high body weight.
- **Waist ÷ height:** under 0.5 is the commonly used target (NICE guidance).

## Limits

The app does not know your medical history. It does not replace a doctor or a coach.
