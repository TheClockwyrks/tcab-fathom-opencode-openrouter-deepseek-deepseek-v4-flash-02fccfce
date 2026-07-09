import { Maze } from './maze';
import { Player } from './player';
import { Predator } from './predators';
import {
  COLS, ROWS, TILE, MAZE_X, MAZE_Y,
  VIS_UNREVEALED, VIS_REMEMBERED, VIS_LIT,
  SONAR_RANGE_BASE, SONAR_RANGE_MIN,
} from './constants';

export class Visibility {
  revealed: number[][];  // 0=unrevealed, 1=remembered
  lit: boolean[][];
  sonarMarked: { r: number; c: number; timer: number; predator: boolean }[] = [];

  constructor() {
    this.revealed = [];
    this.lit = [];
    this.reset();
  }

  reset(): void {
    this.revealed = [];
    this.lit = [];
    for (let r = 0; r < ROWS; r++) {
      this.revealed[r] = [];
      this.lit[r] = [];
      for (let c = 0; c < COLS; c++) {
        this.revealed[r][c] = VIS_UNREVEALED;
        this.lit[r][c] = false;
      }
    }
    this.sonarMarked = [];
  }

  getState(r: number, c: number): number {
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return VIS_UNREVEALED;
    if (this.lit[r][c]) return VIS_LIT;
    return this.revealed[r][c];
  }

  update(dt: number, maze: Maze, player: Player, predators: Predator[]): void {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        this.lit[r][c] = false;
      }
    }

    this.updatePlayerLight(maze, player);

    for (const p of predators) {
      if (p.type === 'listener' && p.listenerPulseTimer >= 0 && p.listenerPulseTimer < 0.1) {
        this.floodSonar(maze, p.state.r, p.state.c, 5);
      }
      if (p.flareCharging) {
        this.floodLight(maze, p.state.r, p.state.c, Math.ceil(192 / TILE));
      } else if (p.flareBloomTimer < 1 && p.flareBloomTimer > 0) {
        this.floodLight(maze, p.state.r, p.state.c, Math.ceil(192 / TILE));
      }
    }

    for (const mark of this.sonarMarked) {
      mark.timer -= dt;
    }
    this.sonarMarked = this.sonarMarked.filter(m => m.timer > 0);
  }

  private updatePlayerLight(maze: Maze, player: Player): void {
    const vr = player.visionRadius;
    const pr = player.r, pc = player.c;
    for (let r = Math.max(0, pr - Math.ceil(vr / TILE)); r <= Math.min(ROWS - 1, pr + Math.ceil(vr / TILE)); r++) {
      for (let c = Math.max(0, pc - Math.ceil(vr / TILE)); c <= Math.min(COLS - 1, pc + Math.ceil(vr / TILE)); c++) {
        const dx = (c - pc) * TILE;
        const dy = (r - pr) * TILE;
        if (Math.sqrt(dx * dx + dy * dy) <= vr) {
          if (this.hasLineOfSight(maze, player.x, player.y, r, c)) {
            this.lit[r][c] = true;
            this.revealed[r][c] = VIS_REMEMBERED;
          }
        }
      }
    }
  }

  floodSonar(maze: Maze, pr: number, pc: number, range: number): void {
    const visited: boolean[][] = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
    const queue: { r: number; c: number; dist: number }[] = [{ r: pr, c: pc, dist: 0 }];
    visited[pr][pc] = true;

    while (queue.length > 0) {
      const { r, c, dist } = queue.shift()!;
      if (dist > range) continue;

      if (maze.isOpen(r, c)) {
        this.lit[r][c] = true;
        this.revealed[r][c] = VIS_REMEMBERED;

        for (let d = 0; d < 4; d++) {
          const nr = r + (d === 0 ? -1 : d === 2 ? 1 : 0);
          let nc = c + (d === 1 ? 1 : d === 3 ? -1 : 0);
          nc = maze.wrap(nc);
          if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && !visited[nr][nc] && maze.isOpen(nr, nc)) {
            visited[nr][nc] = true;
            queue.push({ r: nr, c: nc, dist: dist + 1 });
          }
        }
      }
    }
  }

  floodLight(maze: Maze, pr: number, pc: number, radius: number): void {
    for (let r = Math.max(0, pr - radius); r <= Math.min(ROWS - 1, pr + radius); r++) {
      for (let c = Math.max(0, pc - radius); c <= Math.min(COLS - 1, pc + radius); c++) {
        const dist = Math.sqrt((r - pr) ** 2 + (c - pc) ** 2);
        if (dist <= radius) {
          if (maze.isOpen(r, c)) {
            this.lit[r][c] = true;
            this.revealed[r][c] = VIS_REMEMBERED;
          }
        }
      }
    }
  }

  markPredator(r: number, c: number): void {
    this.sonarMarked.push({ r, c, timer: 1.5, predator: true });
  }

  private hasLineOfSight(maze: Maze, x0: number, y0: number, tr: number, tc: number): boolean {
    const tx = MAZE_X + tc * TILE + TILE / 2;
    const ty = MAZE_Y + tr * TILE + TILE / 2;
    const steps = Math.max(Math.abs(tc - Math.floor((x0 - MAZE_X) / TILE)), Math.abs(tr - Math.floor((y0 - MAZE_Y) / TILE))) * 2 + 1;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = x0 + (tx - x0) * t;
      const y = y0 + (ty - y0) * t;
      const c = Math.floor((x - MAZE_X) / TILE);
      const r = Math.floor((y - MAZE_Y) / TILE);
      if (r >= 0 && r < ROWS && c >= 0 && c < COLS) {
        if (maze.isWall(r, c)) return false;
      }
    }
    return true;
  }
}