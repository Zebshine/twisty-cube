# Twisty Cube

A 3×3 twisty cube (Rubik’s-like) simulator written in React + Vite with a hybrid solver:
- Exact IDDFS (admissible, pruned) for short scrambles, with **pre-planning** that reports move count
- Beginner LBL fallback with guards for long scrambles
- Smooth layer animations and orbit camera

## Run locally

```bash
npm install
npm run dev
```

Open the printed localhost URL (default http://localhost:5173).

## Keys

- Moves: `U D L R F B` (hold **Shift** for prime `'`; add `2` for double turn)
- Space: play/pause
- `C`: scramble (25)
- `S`: solve (plan + execute)
- `Z`: undo (invert history)

## Build

```bash
npm run build
npm run preview
```

## Deploy (GitHub Pages)

1. Build: `npm run build` (outputs to `dist/`)
2. Push `dist/` to `gh-pages` branch:
   ```bash
   git subtree push --prefix dist origin gh-pages
   ```
3. Turn on Pages in repo settings for the `gh-pages` branch.

## License

MIT
