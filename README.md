# Spark Run

A CasaPerks rogue-lite side-scroller. Fly the open-door emblem through one lease year,
shoot spark bursts at rival rewards models, and survive to Renewal Day.

Plain HTML5 Canvas. No build step, no dependencies: the files in this folder are the whole game.

## Deploy to GitHub Pages

1. Create a new repository on GitHub (for example `spark-run`).
2. Upload everything in this folder to the repository root, keeping the `js/` and `assets/`
   folders and the `.nojekyll` file. Either drag the files into **Add file → Upload files**, or:
   ```
   git init && git add . && git commit -m "Spark Run demo"
   git branch -M main
   git remote add origin https://github.com/YOUR-ORG/spark-run.git
   git push -u origin main
   ```
3. In the repository, open **Settings → Pages**. Under **Build and deployment**, choose
   **Deploy from a branch**, branch `main`, folder `/ (root)`, and save.
4. After a minute or two the game is live at `https://YOUR-ORG.github.io/spark-run/`.

Note: on a free GitHub plan, Pages only publishes public repositories, so the code and copy
will be visible. A private repository with Pages needs GitHub Pro, Team or Enterprise.

## Run it locally

Open `index.html` in a browser, or serve the folder: `python3 -m http.server` then visit
`http://localhost:8000`.

## Edit the copy

Every word players read is in `js/content.js`: contrast pop-ups, month intros, Field Guide
cards, end-screen titles, and the **Book a Demo** link (`demoUrl`, currently a placeholder).
The contrast lines are drafts pending legal review. Keep to the guardrails: never name a
competitor, no ROI or savings numbers, green-tier claims only.

## Controls

| Device   | Move                 | Charged shot     | Surprise and Delight | Pause      |
|----------|----------------------|------------------|----------------------|------------|
| Keyboard | Arrows or WASD       | Hold Space       | E                    | Esc or P   |
| Gamepad  | Left stick           | Hold A           | Y                    | Start      |
| Touch    | Drag anywhere        | Hold left button | Tap right button     | Pause icon |

Auto-fire is on by default (F toggles it; when off, hold J to fire). M mutes sound.

## URL options

- `?booth` — trade-show mode: hides Points Center and Settings, returns to the title after
  30 seconds idle, and prints the demo URL on the end screen.
- `?debug` — tester keys: N skips a month, B jumps to the boss, K destroys everything on
  screen, G adds 500 points. Add `&speed=2` to run faster.

## Analytics

If the page loads PostHog, the game sends `sparkrun_*` events: run start, month reached,
perk picks, boss start, win, run end (with cause), and Book a Demo clicks.

## Save data

Recycled Points, upgrades, trims and settings are stored in the browser's localStorage.
Nothing leaves the device.
