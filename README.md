# Gamedevs Trynnabe Alive XXVI

Double-click `index.html` to play in any modern browser. It works offline.

Keep the `fonts` folder next to `index.html`, or the text falls back to a plain monospace font.

## What's here

- `index.html`: the whole game in one file.
- `fonts/`: the Press Start 2P pixel font and its licence (SIL Open Font License).
- `src/`: the files the game is built from.
  - `game.src.html`: the page, styles and scenes.
  - `model.js`: the game rules (money, quality, reviews, sales, endings).
  - `pd.json`: the Pricedown titles, saved as finished outlines. No font file is included.
  - `build.py`: rebuilds `index.html`. Run `python3 src/build.py` from this folder.
  - `sim.js`: plays thousands of random games to check balance. Run `node src/sim.js 20000`.

## Controls

Arrow keys move, Enter or Space picks, and Esc or P pauses. S turns decision timers on or off.

© Nony Khondaker, 2026
