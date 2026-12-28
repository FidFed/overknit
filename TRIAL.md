# One real Sprite run

On 28 December 2026 at 16:44 UTC, a temporary Sprites 2 machine ran the original Overknit agent on Node.js 26.10.0. It used the **overknit-public** Sprites Custom API connector for the GitHub REST API, with a temporary credential limited to public, read-only access. The only board queried by the agent was the [Smart Buildings starter kit](https://github.com/smart-buildings-2026/starter-kit/issues). This was a test of a personal planner. No affiliation, contribution to that project or consultation with its authors is implied.

| Result | Observed |
| --- | ---: |
| Public open issues retained | 5 |
| Time requested by the estimates | 10 h |
| Time budget across five days | 9 h |
| Issues scheduled | 4 |
| Time scheduled | 8 h |
| Issues deferred | 1 |
| Issues manually excluded | 0 |

The agent generated a local viewer, a text summary, a decisions log and a tentative calendar. The test read aggregate counts and checked these files in the Sprite. The durations are estimates. No calendar was imported and no comment was posted. No public service was started. The Sprite, connector and temporary credentials were removed after the test.

## What is reproducible

The seven source files under [trial](trial/) are the original files that ran on the Sprite. The test harness verified their bytes against the local archive before running the agent. The repository manifest includes each file. No real issue titles, snapshots, credentials or calendar entries from the trial are distributed. These figures are the author's record of one run, not an attestation from Fly or GitHub. The public issue list changes over time.

The corresponding agent command inside the test environment was equivalent to the following invocation from that directory, with a new output path.

~~~sh
node agent.cjs --sprite smart-buildings-2026/starter-kit --out example-run
~~~

For a live run use the current code in the project root and follow [the connector guide](gateway/README.md). For an offline comparison from the repository root, run `node verify.cjs`. The latter checks both planners on fictional examples. It has no access to the trial board.

## Changes after that run

The current build keeps the same connector and sweater renderer. It adds a browser-only personal list, selectable dates and a start date flag. The historical build started with the UTC read date, so its first block might already be in the past. The current default is the next UTC date. The new build also checks invalid schedules more strictly, shows custom estimates correctly and clarifies recovery targets in the exported text. It has been exercised offline with simulated connector data. The live figures above belong to the archived build.
