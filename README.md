# Overknit

**[Try the sweater](https://fidfed.github.io/overknit/) · [Provalo in italiano](https://fidfed.github.io/overknit/#it) · [Sprite run](TRIAL.md)**

Friday is yours. Your issue tracker disagrees.

Overknit is a personal planning agent for [Fly.io Hack-mas](https://fly.io/hackmas/). A Sprite reads a public GitHub backlog through a Sprites Custom API connector. The agent schedules what fits, tries forcing in every deferred issue and drafts the trade-offs. The sweater gets longer sleeves wherever a deadline asks more than the time available.

Open **index.html** to try the sample or enter tasks in **My list**. The browser does the fitting on your device. It needs no account, server or model key. You can save the page and use it offline.

## Try three decisions

1. **Make it fit.** A fictional shop needs 17 hours of work. You have nine. Five complete jobs fit in eight and a half hours.
2. **An urgent issue just landed.** The pickup QR codes fail. Issue 628 replaces 626 and uses the remaining half-hour.
3. **See my plan → Later.** Inspect the cost under issue 621. Pin it. Issues 582 and 604 move out. Friday stays free.

The eight original issues, the rush job and the shop are fictional. The sample starts on 28 December 2026. **My list** lets you try up to 100 of your own tasks, pick five dates, set deadlines within that window and keep any days free. Moving a personal list shifts its deadlines with the week. Moving a GitHub snapshot preserves its milestone dates. Change hours with the plus and minus buttons.

Changes last for this tab until reset or reload. Going back to the sample clears the personal list. Save the summary before leaving. Overknit never posts a comment or imports a calendar. Download the text, sweater image or tentative calendar if you want to keep them. Check for conflicts and remove a previous import before using a new one.

## Run locally

Use Node.js 20 or newer. There are no package dependencies. From the project root, choose new destination folders.

~~~sh
node agent.cjs --demo --out sample
node agent.cjs --demo --rush --out sample-rush
node agent.cjs --demo --policy preferences.json --out sample-pins
node verify.cjs
~~~

Each run creates an HTML viewer, decisions.json, plan.txt and, when there is scheduled work, focus.ics. COMPLETE.txt is written last. Existing destinations are refused. Discard incomplete results. The example policy pins issue 621, overrides its estimate, skips issue 591 and adds a ten percent buffer.

## Read a public repository on a Sprite

[Connector setup, permissions and cleanup](gateway/README.md) · [Live trial and source files](TRIAL.md)

Run this inside a Sprites 2 Sprite authorised for the **overknit-public** Custom API connector. Replace OWNER/PUBLIC-REPOSITORY with the intended public repository.

~~~sh
node agent.cjs --sprite OWNER/PUBLIC-REPOSITORY --out my-plan
~~~

A new snapshot starts on the day after the UTC read date by default. To specify a start, append `--start YYYY-MM-DD` with a date on or after the read date. Check your local time zone before importing. You can use **Set dates** in the saved viewer to choose a future date without contacting GitHub again. The connector is invoked only on an explicit Sprite read.

A run checks that the repository is public, reads up to 100 open issues from at most three pages and ignores pull requests. A partial list is flagged. If connector discovery or validation fails the run stops. No sample data is substituted. Keep any result from a real board private. The public demo is built solely from the fictional example.

On 28 December 2026 a single Sprite read five real public issues through the connector. Four fit into eight estimated hours. One was deferred. The live test used an earlier version of this viewer and default dates. The exact seven files and subsequent changes are documented in [TRIAL.md](TRIAL.md).

## Scheduling assumptions

The five daily capacities are counts of half-hours. Calendar events use floating local time starting at 09:00. They have no invitees, alarms or network actions.

* A zero in days protects that day. A positive entry gives up to 16 half-hours. A pin is a personal priority. An explicit skip removes a task from consideration. A pinned task still has to meet its deadline. Unmet pins and delayed critical issues are flagged.
* Each estimate is a whole number of half-hours. User overrides come first. The parser recognises time labels such as est:45m and size labels such as size:S. It uses the largest conflicting estimate at each level. The fallbacks are one hour for documentation, three for a feature, two otherwise. The optional 10, 25 or 50 percent buffer rounds up per job. Size labels XS, S, M, L, XL and XXL mean 0.5, 1, 2, 4, 8 and 16 hours.
* Milestone deadlines use UTC dates and are capped by the horizon. An overdue deadline becomes a recovery target on the first day. The solver assumes all work is currently available, can pause between half-hours and has no dependencies or setup costs. It only counts a job once it is fully allocated.
* Selection maximises the number of personal pins, then critical issues, then points. Ties prefer less time and finally a fixed issue order. Priority contributes 2, 8, 15 or 20 points. A deadline on day zero through four adds 14, 12, 10, 8 or 6. Each fortnight of age adds one point up to three. Every five comments add one point up to two.
* Sorting by deadline suffices under these assumptions. Moving an earlier deadline ahead of a later one cannot invalidate a feasible completion. The solver keeps the best objective at every possible used-slot count in this order. A task may be taken only if the resulting work fits by its own cutoff. For each deferral it repeats that calculation with the task forced, revealing exact displacement or the missing time. The ordinary pass needs O(nC) state transitions for n issues and C slots. Output lists are stored directly for clarity.

The sweater reflects the hours on the front and the maximum cumulative deficit at any deadline in the sleeves, capped at eight hours of visible extension. The stripe colour is derived from each issue number and repeats for its time allocation. The bands are illustrative and can reuse a colour. The list and calendar carry the exact numbers. All stitches, patterns and paths are drawn locally by knit.js.

## Tests

The independent test enumerates every possible subset for 3,500 small generated cases, packing work backwards into the latest available slots. It checks all 8,518 forced alternatives. It separately exercises the 100-issue bound, date changes, multiline and multibyte calendar values, empty plans and invalid policies. CLI tests cover offline operation and a mocked connector. The gateway has 15 additional tests. The browser preview was checked in Chrome at widths from 320 to 1,600 pixels. The ad hoc checks cannot guarantee identical behaviour on other machines.

## Licence

The project code and fictional sample are provided under the [MIT licence](LICENSE). Any issues you read remain subject to the rights of their authors. No real issue content is included here.
