# Filament Commutator

A small, dependency-free 2D circuit-routing puzzle. Rotate the commutators to
carry a signal from the source to the receiver.

## Run the game

No build or package installation is required. From this folder, run:

```powershell
python -m http.server 8000
```

Then open <http://localhost:8000> in a browser. You can also open `index.html`
directly, but the local server is recommended for consistent browser storage.

## Play and test

- Start at **Level 1 · Easy** for a 9-tile route. Completing it unlocks and
  automatically advances to **Level 2 · Hard**, a 15-tile route. Level 2 can
  also be opened immediately from the completion banner.
- Click a commutator to rotate clockwise; Shift-click rotates counter-clockwise.
- Connect the source to the receiver. A powered line, completion rating, moves,
  and elapsed time are shown as you play.
- Try **Undo**, **Hint**, **Pause**, and **Restart**. The arrow keys move between
  commutators; Enter or Space rotates the focused tile. H, P, and R are shortcuts
  for hint, pause, and restart.
- Toggle sound and high contrast, then reload the page to verify those
  preferences persist. The current level, Level 2 unlock, and best time/move
  records are saved in this browser's local storage.
- Check the layout at desktop width and at 320 px wide. Enable the operating
  system's reduced-motion preference and confirm the signal animation is
  minimized.

There is no external test runner. The checks above can be performed in any
modern browser without installing dependencies.

## Save and publish a stage

Each development stage is intended to have its own non-empty commit. After
making and testing one stage, review and commit only its changed files:

```powershell
git status
git diff --check
git add index.html style.css game.js README.md
git diff --cached
git commit -m "Stage NN: Describe the tested improvement"
git push origin main
```

Use the actual stage number and a distinct message. If `git status` shows no
changes, do not create a commit. If the push is rejected, authenticate with a
GitHub account that has write access to the configured remote, then push the
existing commit; do not create a replacement or duplicate commit.

## Development stages

1. Built the playable commutator puzzle and signal path.
2. Added Easy and Hard routes as the basis for the two-level campaign.
3. Added circuit restart.
4. Added completion feedback.
5. Added a timer that starts on the first move and stops on completion.
6. Saved best solve times per difficulty.
7. Added move undo.
8. Added a single-tile hint.
9. Added arrow-key tile navigation.
10. Added optional synthesized sound.
11. Saved difficulty and sound preferences.
12. Added live powered-route progress.
13. Improved narrow-screen layout.
14. Added an accessible instructions dialog.
15. Added pause and resume.
16. Saved best move counts per difficulty.
17. Added signal animation and reduced-motion support.
18. Announced powered state to screen readers.
19. Added H, P, and R shortcuts.
20. Added counter-clockwise rotation.
21. Added move-efficiency star ratings.
22. Added persistent high-contrast mode.
23. Added a confirmed per-level record reset.
24. Documented gameplay, testing, and the Git workflow.
25. Added a browser-tab icon and completed release checks for both levels.
26. Made Level 1 completion unlock and automatically advance to Level 2.
