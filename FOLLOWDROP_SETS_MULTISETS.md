# FollowDrop — Sets/Multisets update

**Status:** Integrated into the GitHub feature/sets-multisets-analysis review branch. See pull request #1 and the FollowDrop validation workflow for build and release status. The instructions below document the original preparation package; do not run its installer again on a checkout that already contains the update. The Java program remains independently runnable.

## What is new

- `src/utils/socialAnalysis.js`: reusable Set and Map analysis engine. Canonicalizes valid Instagram/X usernames to lowercase; removes case variants and duplicate `@`-prefixed identities. Preserves the input order of distinct usernames for the existing result categories.
- `src/components/AdvancedAnalysis.jsx` and `.css`: new local-first advanced insights panel with shared connection frequency, pairwise Jaccard overlap, and historical follower persistence. The existing archive tool, CSV exports, and snapshot controls remain in App.jsx.
- `java/FollowDropAnalysis.java`: independently runnable Java counterpart, with documented set operations and a HashMap multiset. No Java backend is required by the site. This is the single-file class submission.
- `tests/`: regression tests for both engines and synthetic input files. No real user data is included.

## Application and interpretation

Use the existing Instagram or X import to obtain a list, then copy the appropriate current list into a Shared connections slot, or paste a normalized plain-text list. Each slot must represent a distinct voluntarily provided account on the same platform and in the same direction. Use **followers** for audience overlap and **following** for commonly followed accounts. The interface supports up to 20 lists and explicit observed empty lists. It cannot verify ownership or source uniqueness itself; the user confirms these conditions. Entries stay in component memory; no new persistent storage or network transfer is introduced.

For follower persistence, select two or more saved Instagram snapshots from one account, then confirm that they are distinct complete observations. The count is presence in selected snapshots divided by the number of those snapshots. It is not a duration, proof of continuous following, or a prediction. Missing usernames may also reflect account changes or incomplete exports, rather than deliberate unfollows. Jaccard similarity is undefined when both lists are empty (shown as N/A).

## Integrate into the existing checkout

1. Extract the ZIP to a folder **outside** your FollowDrop checkout.
2. In VS Code, open the existing FollowDrop folder and inspect `git status`. Create a review branch if desired. Do not overwrite any uncommitted work.
3. Run the following from the FollowDrop repository root (replace the path with the extracted bundle path):

```sh
node "/path/to/followdrop_update/apply_update.mjs" . --check
node "/path/to/followdrop_update/apply_update.mjs" .
git diff -- src/App.jsx
git status --short
```

The installer checks the exact Git blob of the reviewed `main` source (App.jsx blob `5f97c9cdedc0a2f2b0a3b22438803d47de298fe6`) and refuses to apply if that file has changed or any new target exists. It changes six verified locations in App.jsx, adds the listed files, and does not modify package.json, existing CSS, archive parser bodies, storage keys, or deployment configuration. It does not commit or push. If the revision has changed, rebase the update on the current source rather than bypassing the preflight.

## Run the Java program

From the repository root (JDK 8+ language constructs, tested on JDK 21):

```sh
javac -d build/java java/FollowDropAnalysis.java
java -cp build/java FollowDropAnalysis
java -cp build/java FollowDropAnalysis relationships tests/sample-a.txt tests/sample-b.txt
java -cp build/java FollowDropAnalysis changes tests/sample-a.txt tests/sample-b.txt
java -cp build/java FollowDropAnalysis shared tests/sample-a.txt tests/sample-b.txt tests/sample-c.txt
java -cp build/java FollowDropAnalysis persistence tests/sample-a.txt tests/sample-b.txt tests/sample-c.txt
```

For X usernames, put `--x` before the mode. Each input is a UTF-8 text file of usernames, separated by newline, comma, or whitespace. A confirmed empty list can be represented by an empty file. A duplicate file path or invalid username causes a clear error and nonzero exit code. The class runs with no arguments as a synthetic demonstration and has no external dependencies. Submit `java/FollowDropAnalysis.java` by itself. Review the Author field and add your full surname if the course requires it.

## Regression testing

```sh
node --test tests/followdrop-analysis.test.mjs
javac -Xlint:all -d build/java java/FollowDropAnalysis.java tests/FollowDropAnalysisTest.java
java -cp build/java FollowDropAnalysisTest
javadoc -quiet -Xdoclint:all -d build/javadoc java/FollowDropAnalysis.java
```

Run the production Vite build and browser regression on your actual checkout before merging:

```sh
npm ci
npm run build
npm run dev
```

Check these cases on the actual website: Instagram ZIP and text upload; X ZIP upload; mutuals and both non-followback directions; saving, comparing, deleting and clearing snapshots; existing CSV downloads; new advanced insights link; shared sample (Alex 3/3, John and Sarah 2/3, lists 1/2 overlap 50%); blank and invalid list errors; two empty lists show N/A; mobile layout; historical snapshot selection. Verify the privacy page and the existing Facebook planned-mode placeholder are unaffected.

## Verification completed in the preparation environment

- Java 21 compilation with `-Xlint:all`, all 29 regression checks, Javadoc validation with `-Xdoclint:all`, all four file-based modes, synthetic default demonstration, and invalid-input/duplicate-path failure behavior passed.
- Node 22: all nine regression test groups passed, including 50,000 usernames per list. Java and JavaScript both produce the same expected results for the synthetic sample.
- The new JSX component transpiled without syntax errors. Its isolated browser smoke test ran in Chromium using locally available React 18.2.0: example loading, multiset and overlap results, case-insensitive search, invalid/blank/explicit-empty inputs, reuse of a current X list, snapshot selection and reconfirmation, and 375px viewport layout passed with no uncaught page errors.
- The six integration transformations were executed against the live GitHub App.jsx source in a read-only connector session; all exact anchors matched and existing archive parser, snapshot, and CSV functions remained present.
- **Not yet verified:** The full production React 18.3/Vite build, end-to-end archive import flow, and local VS Code state. The preparation environment could not clone GitHub or install the project's dependencies. The new panel's isolated browser test is not a full website integration test. Run the above commands and checks in the actual checkout before commit/merge.

## References verified for the application

1. Antoniades & Dovrolis (2015), *Co-evolutionary dynamics in social networks: a case study of Twitter*, section “Unfollow data”: https://link.springer.com/article/10.1186/s40649-015-0023-6 — sets from successive observations and detecting missing followers.
2. Chamberlain et al. (2018), *Real-time community detection in full social networks on a laptop*, similarity metric and computing Jaccard similarities: https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0188702 — Jaccard comparison of social-network neighbor sets. FollowDrop computes exact Jaccard, not the paper's minhash algorithm.
3. AlMahmoud & AlKhalifa (2018), *TSim: a system for discovering similar users on Twitter*, “Signal 1: Followings and followers relationship similarity”: https://link.springer.com/article/10.1186/s40537-018-0147-2 — appearance counts across relationship lists; motivates multiset frequency representation, but does not assert that the paper explicitly uses a multiset implementation.
4. Oracle Java SE 21 HashSet and HashMap API documentation (included in Java header): https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/HashSet.html and https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/HashMap.html
5. MDN Set and Map documentation: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Set and https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map
