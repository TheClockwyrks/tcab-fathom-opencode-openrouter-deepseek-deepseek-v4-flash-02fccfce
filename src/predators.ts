import { Maze } from './maze';
import { Player } from './player';
import {
  TILE, DIR, DX, DY, OPPOSITE, COLS, ROWS, MAZE_X, MAZE_Y,
  SONAR_RANGE_BASE, DEPTH_SPEED_MULT, DEPTH_SPEED_CAP,
} from './constants';

interface PredatorState {
  r: number;
  c: number;
  x: number;
  y: number;
  facing: number;
  speed: number;
  patrolSpeed: number;
  chaseSpeed: number;
  huntFix: { r: number; c: number } | null;
  huntLinger: number;
  state: 'patrol' | 'hunt';
  inDen: boolean;
  releaseTime: number;
  animFrame: number;
  animTimer: number;
  patrolDir: number;
  timer: number;
}

export class Predator {
  state: PredatorState;
  type: 'lure' | 'listener' | 'flarefish';
  private maze: Maze;
  private player: Player;
  depth: number = 1;

  lureTellTimer: number = 0;
  listenerPulseTimer: number = 0;
  flareTimer: number = 0;
  flareCharging: boolean = false;
  flareChargeTimer: number = 0;
  flareBloomTimer: number = 0;
  flareBloomPhase: number = 0;
  listenerSpeed: number = 0;

  constructor(type: 'lure' | 'listener' | 'flarefish', maze: Maze, player: Player, releaseTime: number) {
    this.type = type;
    this.maze = maze;
    this.player = player;
    const speeds = this.getSpeeds(1);
    this.state = {
      r: maze.den.gateR, c: maze.den.gateC,
      x: 0, y: 0,
      facing: 2, speed: speeds.patrol,
      patrolSpeed: speeds.patrol, chaseSpeed: speeds.chase,
      huntFix: null, huntLinger: 0,
      state: 'patrol', inDen: true,
      releaseTime: releaseTime,
      animFrame: 0, animTimer: 0,
      patrolDir: 2, timer: 0,
    };
    this.state.x = this.tileCenterX(this.state.c);
    this.state.y = this.tileCenterY(this.state.r);
    this.listenerSpeed = speeds.chase;
  }

  private getSpeeds(d: number) {
    const mult = Math.min(1 + DEPTH_SPEED_MULT * (d - 1), DEPTH_SPEED_CAP);
    if (this.type === 'lure') return { patrol: 116 * mult, chase: 116 * mult };
    if (this.type === 'listener') return { patrol: 120 * mult, chase: 184 * mult };
    return { patrol: 116 * mult, chase: 116 * mult };
  }

  setDepth(d: number): void {
    this.depth = d;
    const speeds = this.getSpeeds(d);
    this.state.patrolSpeed = speeds.patrol;
    this.state.chaseSpeed = speeds.chase;
    if (this.type === 'listener') {
      this.listenerSpeed = speeds.chase;
    }
  }

  tileCenterX(c: number): number { return MAZE_X + c * TILE + TILE / 2; }
  tileCenterY(r: number): number { return MAZE_Y + r * TILE + TILE / 2; }

  reset(): void {
    const speeds = this.getSpeeds(this.depth);
    this.state.r = this.maze.den.gateR;
    this.state.c = this.maze.den.gateC;
    this.state.x = this.tileCenterX(this.state.c);
    this.state.y = this.tileCenterY(this.state.r);
    this.state.facing = 2;
    this.state.speed = speeds.patrol;
    this.state.patrolSpeed = speeds.patrol;
    this.state.chaseSpeed = speeds.chase;
    this.state.huntFix = null;
    this.state.huntLinger = 0;
    this.state.state = 'patrol';
    this.state.inDen = true;
    this.state.animFrame = 0;
    this.state.animTimer = 0;
    this.state.patrolDir = 2;
    this.listenerSpeed = speeds.chase;
    this.lureTellTimer = 0;
    this.listenerPulseTimer = 0;
    this.flareTimer = 0;
    this.flareCharging = false;
    this.flareChargeTimer = 0;
    this.flareBloomTimer = 0;
    this.flareBloomPhase = 0;
  }

  release(): void {
    this.state.inDen = false;
    this.state.r = this.maze.den.gateR;
    this.state.c = this.maze.den.gateC;
    this.state.x = this.tileCenterX(this.state.c);
    this.state.y = this.tileCenterY(this.state.r);
  }

  update(dt: number, time: number): void {
    if (this.state.inDen) {
      if (time >= this.state.releaseTime) {
        this.release();
      } else {
        return;
      }
    }

    this.state.animTimer += dt;
    if (this.state.animTimer > 0.15) {
      this.state.animFrame = (this.state.animFrame + 1) % 2;
      this.state.animTimer = 0;
    }

    this.updateSenses(dt, time);
    this.updateMovement(dt);
  }

  private updateSenses(dt: number, time: number): void {
    if (this.type === 'lure') {
      this.lureTellTimer += dt;
      const dist = this.gridDist(this.state.r, this.state.c, this.player.r, this.player.c);
      const g = this.player.brightness;
      const detectRange = Math.ceil((128 + 192 * g) / TILE);
      if (dist <= detectRange && this.hasLineOfSight()) {
        this.state.huntFix = { r: this.player.r, c: this.player.c };
        this.state.huntLinger = 2;
        this.state.state = 'hunt';
      } else if (this.state.huntLinger > 0) {
        this.state.huntLinger -= dt;
        if (this.state.huntLinger <= 0) {
          this.state.state = 'patrol';
          this.state.huntFix = null;
        }
      }
    } else if (this.type === 'listener') {
      this.listenerPulseTimer += dt;
      const closeDist = this.gridDist(this.state.r, this.state.c, this.player.r, this.player.c);
      if (closeDist <= 2) {
        this.state.huntFix = { r: this.player.r, c: this.player.c };
        this.state.huntLinger = 5;
        this.state.state = 'hunt';
      } else if (this.state.huntLinger > 0) {
        this.state.huntLinger -= dt;
        if (this.state.huntLinger <= 0) {
          this.state.state = 'patrol';
          this.state.huntFix = null;
        }
      }
    } else if (this.type === 'flarefish') {
      this.flareTimer += dt;
      if (this.flareCharging) {
        this.flareChargeTimer += dt;
        if (this.flareChargeTimer >= 0.5) {
          this.flareCharging = false;
          this.flareBloomTimer = 0;
          this.flareBloomPhase = 0;
          const fx = this.state.x, fy = this.state.y;
          const px = this.player.x, py = this.player.y;
          const dist = Math.sqrt((px - fx) ** 2 + (py - fy) ** 2);
          if (dist <= 192) {
            if (this.hasLineOfSight()) {
              this.state.huntFix = { r: this.player.r, c: this.player.c };
              this.state.huntLinger = 4;
              this.state.state = 'hunt';
            }
          }
        }
      } else if (this.flareBloomTimer < 1) {
        this.flareBloomTimer += dt;
        this.flareBloomPhase = Math.min(7, Math.floor(this.flareBloomTimer / 1 * 8));
      } else {
        if (this.flareTimer >= 7) {
          this.flareTimer = 0;
          this.flareCharging = true;
          this.flareChargeTimer = 0;
        }
      }
      if (this.state.huntLinger > 0) {
        this.state.huntLinger -= dt;
        if (this.state.huntLinger <= 0) {
          this.state.state = 'patrol';
          this.state.huntFix = null;
        }
      }
    }
  }

  onSonarPulse(playerR: number, playerC: number): void {
    if (this.type === 'listener') {
      this.state.huntFix = { r: playerR, c: playerC };
      this.state.huntLinger = 5;
      this.state.state = 'hunt';
    }
  }

  private isBlinded(): boolean {
    if (this.type === 'listener') return false;
    for (const cloud of this.player.inkClouds) {
      const dx = this.state.x - cloud.x;
      const dy = this.state.y - cloud.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < cloud.radius) return true;
      const pdx = this.player.x - cloud.x;
      const pdy = this.player.y - cloud.y;
      const pDist = Math.sqrt(pdx * pdx + pdy * pdy);
      if (pDist < cloud.radius) return true;
    }
    return false;
  }

  private updateMovement(dt: number): void {
    if (this.isBlinded() && this.state.state === 'hunt') {
      this.state.state = 'patrol';
      this.state.huntFix = null;
    }

    const speed = this.state.state === 'hunt' ?
      (this.type === 'listener' ? this.listenerSpeed : this.state.chaseSpeed) :
      this.state.patrolSpeed;

    if (this.type === 'listener' && this.state.state === 'hunt') {
      const targetSpeed = this.state.chaseSpeed;
      if (this.listenerSpeed < targetSpeed) {
        this.listenerSpeed = Math.min(targetSpeed, this.listenerSpeed + 50 * dt);
      }
    }

    const actualSpeed = this.type === 'listener' && this.state.state === 'hunt' ? this.listenerSpeed : speed;
    const dist = actualSpeed * dt;
    const tileCenterX = this.tileCenterX(this.state.c);
    const tileCenterY = this.tileCenterY(this.state.r);
    const atCenter = Math.abs(this.state.x - tileCenterX) < 1 && Math.abs(this.state.y - tileCenterY) < 1;

    if (atCenter) {
      this.state.x = tileCenterX;
      this.state.y = tileCenterY;

      const dir = this.chooseDirection();
      this.state.facing = dir;
      this.state.patrolDir = dir;

      const nr = this.state.r + DY[dir];
      let nc = this.state.c + DX[dir];
      nc = this.maze.wrap(nc);
      if (this.maze.isOpen(nr, nc) && !this.maze.isInDen(nr, nc)) {
        this.state.r = nr;
        this.state.c = nc;
        this.state.x += DX[dir] * dist;
        this.state.y += DY[dir] * dist;
      }
    } else {
      this.state.x += DX[this.state.facing] * dist;
      this.state.y += DY[this.state.facing] * dist;

      const targetX = tileCenterX + DX[this.state.facing] * (TILE / 2);
      const targetY = tileCenterY + DY[this.state.facing] * (TILE / 2);

      if (this.state.facing === 0 && this.state.y <= targetY) {
        this.state.y = targetY;
      }
      if (this.state.facing === 2 && this.state.y >= targetY) {
        this.state.y = targetY;
      }
      if (this.state.facing === 3 && this.state.x <= targetX) {
        this.state.x = targetX;
      }
      if (this.state.facing === 1 && this.state.x >= targetX) {
        this.state.x = targetX;
      }
    }

    if (this.state.x < MAZE_X) this.state.x += COLS * TILE;
    if (this.state.x > MAZE_X + COLS * TILE) this.state.x -= COLS * TILE;
  }

  private chooseDirection(): number {
    if (this.state.state === 'hunt' && this.state.huntFix) {
      const targetR = this.state.huntFix.r;
      const targetC = this.state.huntFix.c;
      let bestDir = this.state.facing;
      let bestDist = Infinity;

      const dirs = [0, 1, 2, 3];
      for (const d of dirs) {
        const nr = this.state.r + DY[d];
        let nc = this.state.c + DX[d];
        nc = this.maze.wrap(nc);
        if (this.maze.isOpen(nr, nc) && !this.maze.isInDen(nr, nc)) {
          if (this.type === 'listener' && this.state.state === 'hunt') {
            const canTurn = this.listenerSpeed <= 130;
            if (d !== this.state.facing && d !== OPPOSITE[this.state.facing] && !canTurn) continue;
          }
          const dist = Math.abs(nr - targetR) + Math.abs(nc - targetC);
          if (dist < bestDist) {
            bestDist = dist;
            bestDir = d;
          }
        }
      }
      return bestDir;
    }

    const dirs = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
    const reverse = OPPOSITE[this.state.facing];
    for (const d of dirs) {
      if (d === reverse) continue;
      const nr = this.state.r + DY[d];
      let nc = this.state.c + DX[d];
      nc = this.maze.wrap(nc);
      if (this.maze.isOpen(nr, nc) && !this.maze.isInDen(nr, nc)) {
        return d;
      }
    }

    const nr = this.state.r + DY[reverse];
    let nc = this.state.c + DX[reverse];
    nc = this.maze.wrap(nc);
    if (this.maze.isOpen(nr, nc) && !this.maze.isInDen(nr, nc)) {
      return reverse;
    }
    return this.state.facing;
  }

  private hasLineOfSight(): boolean {
    const x0 = this.state.x, y0 = this.state.y;
    const x1 = this.player.x, y1 = this.player.y;
    const steps = Math.max(Math.abs(this.state.r - this.player.r), Math.abs(this.state.c - this.player.c)) + 1;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t;
      const c = Math.floor((x - MAZE_X) / TILE);
      const r = Math.floor((y - MAZE_Y) / TILE);
      if (r >= 0 && r < ROWS && c >= 0 && c < COLS) {
        if (this.maze.isWall(r, c)) return false;
      }
    }
    return true;
  }

  private gridDist(r1: number, c1: number, r2: number, c2: number): number {
    return Math.abs(r1 - r2) + Math.abs(c1 - c2);
  }

  checkContact(): boolean {
    if (this.state.inDen) return false;
    const dx = this.state.x - this.player.x;
    const dy = this.state.y - this.player.y;
    return Math.sqrt(dx * dx + dy * dy) < TILE * 0.8;
  }
}