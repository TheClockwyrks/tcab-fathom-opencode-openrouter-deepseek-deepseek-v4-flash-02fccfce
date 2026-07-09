# Fathom

**Fathom** is a bioluminescent deep-sea maze chase for the browser. You are a small glowing forager threading the flooded corridors of a pitch-dark trench, grazing drifting plankton while three very different predators hunt you.

## How to run

### Install dependencies

```bash
npm ci
```

### Development

```bash
npx vite
```

### Production build

```bash
npm run build
```

The static site is produced into `dist/`. Serve it with any static file server:

```bash
npx serve dist
```

## Controls

| Action | Key |
| --- | --- |
| Move | Arrow keys or W/A/S/D |
| Sonar pulse | Space |
| Release ink | Shift |
| Pause | Esc or P |
| Menu navigation | Arrow Up/Down or W/S |
| Confirm | Enter or Space |

## Gameplay

The trench is dark. Your light reveals only what is in direct line of sight. Sonar pulses flood through corridors, revealing around corners — but they attract the Listener. Eat plankton to score points and brighten your glow, but brightness also attracts the Lure.

### Predators

- **The Lure** (#ffd166) — hunts by sight. Its detection range grows with your brightness. Counter: go dim or drop ink.
- **The Listener** (#c46bff) — hunts by sound. Sonar pulses give it your position. It's faster than you on straightaways but overshoots turns. Counter: juke it at corners.
- **The Flarefish** (#ff7a59) — hunts by its own flare. Every 7 seconds it emits a bright bloom. If you're caught in the light, it acquires you. Counter: hide behind walls or drop ink.

### Ink

Ink blinds the Lure and Flarefish but not the Listener. It has an 8-second cooldown.

### Depth

Clear all plankton in a trench to descend to the next, deeper trench. Predators get faster and sonar range shrinks with each depth.