import { Maze } from './maze';
import {
  TILE, PLAYER_SPEED, BRIGHTNESS_PER_PLANKTON, BRIGHTNESS_HALF_LIFE,
  VISION_BASE, VISION_MAX, SONAR_COOLDOWN, INK_COOLDOWN, INK_RADIUS, INK_DURATION,
  DIR, DX, DY, OPPOSITE, COLS, MAZE_X, MAZE_Y,
} from './constants';

export class Player {
  r: number;
  c: number;
  x: number;
  y: number;
  facing: number = 2;
  desiredDir: number | null = null;
  moving: boolean = false;
  brightness: number = 0;
  animFrame: number = 0;
  animTimer: number = 0;
  sonarCooldown: number = 0;
  inkCooldown: number = 0;
  inkClouds: InkCloud[] = [];
  alive: boolean = true;

  constructor(startR: number, startC: number) {
    this.r = startR;
    this.c = startC;
    this.x = MAZE_X + startC * TILE + TILE / 2;
    this.y = MAZE_Y + startR * TILE + TILE / 2;
  }

  reset(startR: number, startC: number): void {
    this.r = startR;
    this.c = startC;
    this.x = MAZE_X + startC * TILE + TILE / 2;
    this.y = MAZE_Y + startR * TILE + TILE / 2;
    this.facing = 2;
    this.desiredDir = null;
    this.moving = false;
    this.brightness = 0;
    this.sonarCooldown = 0;
    this.inkCooldown = 0;
    this.inkClouds = [];
    this.alive = true;
  }

  get visionRadius(): number {
    return VISION_BASE + (VISION_MAX - VISION_BASE) * this.brightness;
  }

  get visionRangeTiles(): number {
    return Math.ceil(this.visionRadius / TILE);
  }

  canSonar(): boolean {
    return this.sonarCooldown <= 0;
  }

  canInk(): boolean {
    return this.inkCooldown <= 0;
  }

  emitSonar(): void {
    if (this.canSonar()) {
      this.sonarCooldown = SONAR_COOLDOWN;
    }
  }

  emitInk(): void {
    if (this.canInk()) {
      this.inkCooldown = INK_COOLDOWN;
      this.inkClouds.push({
        x: this.x,
        y: this.y,
        radius: 0,
        maxRadius: INK_RADIUS,
        timer: INK_DURATION,
      });
    }
  }

  update(dt: number, maze: Maze): void {
    if (!this.alive) return;

    if (this.sonarCooldown > 0) this.sonarCooldown -= dt;
    if (this.inkCooldown > 0) this.inkCooldown -= dt;

    if (this.brightness > 0) {
      this.brightness *= Math.pow(0.5, dt / BRIGHTNESS_HALF_LIFE);
      if (this.brightness < 0.01) this.brightness = 0;
    }

    for (const cloud of this.inkClouds) {
      cloud.timer -= dt;
      if (cloud.radius < cloud.maxRadius) {
        cloud.radius += cloud.maxRadius * dt * 4;
        if (cloud.radius > cloud.maxRadius) cloud.radius = cloud.maxRadius;
      }
    }
    this.inkClouds = this.inkClouds.filter(c => c.timer > 0);

    const speed = PLAYER_SPEED;
    const dist = speed * dt;
    const tileCenterX = MAZE_X + this.c * TILE + TILE / 2;
    const tileCenterY = MAZE_Y + this.r * TILE + TILE / 2;
    const atCenter = Math.abs(this.x - tileCenterX) < 1 && Math.abs(this.y - tileCenterY) < 1;

    if (atCenter) {
      this.x = tileCenterX;
      this.y = tileCenterY;

      if (this.desiredDir !== null) {
        const dd = this.desiredDir;
        const nr = this.r + DY[dd];
        let nc = this.c + DX[dd];
        if (nc < 0) nc = COLS - 1;
        if (nc >= COLS) nc = 0;
        const canTurn = maze.isOpen(nr, this.wrapFix(nc, maze)) && !maze.isInDen(nr, this.wrapFix(nc, maze));
        const isReverse = dd === OPPOSITE[this.facing];
        if (canTurn || isReverse) {
          this.facing = dd;
          this.desiredDir = null;
        }
      }

      const fwdR = this.r + DY[this.facing];
      let fwdC = this.c + DX[this.facing];
      fwdC = this.wrapFix(fwdC, maze);
      const canMove = maze.isOpen(fwdR, fwdC) && !maze.isInDen(fwdR, fwdC);
      if (canMove) {
        this.moving = true;
        this.r = fwdR;
        this.c = fwdC;
        this.x += DX[this.facing] * dist;
        this.y += DY[this.facing] * dist;
      } else {
        this.moving = false;
      }
    } else {
      const targetX = tileCenterX + DX[this.facing] * (TILE / 2);
      const targetY = tileCenterY + DY[this.facing] * (TILE / 2);
      let canMove = true;
      if (this.facing === 0 && this.y - dist < targetY) canMove = false;
      if (this.facing === 2 && this.y + dist > targetY) canMove = false;
      if (this.facing === 3 && this.x - dist < targetX) canMove = false;
      if (this.facing === 1 && this.x + dist > targetX) canMove = false;

      if (canMove) {
        this.x += DX[this.facing] * dist;
        this.y += DY[this.facing] * dist;
        this.moving = true;
      } else {
        this.x = targetX;
        this.y = targetY;
        this.moving = false;
      }

      const cx = MAZE_X + this.c * TILE + TILE / 2;
      const cy = MAZE_Y + this.r * TILE + TILE / 2;
      if (Math.abs(this.x - cx) < 1 && Math.abs(this.y - cy) < 1) {
        this.x = cx;
        this.y = cy;
      }
    }

    if (this.x < MAZE_X) this.x += COLS * TILE;
    if (this.x > MAZE_X + COLS * TILE) this.x -= COLS * TILE;

    this.animTimer += dt;
    if (this.moving && this.animTimer > 0.12) {
      this.animFrame = (this.animFrame + 1) % 2;
      this.animTimer = 0;
    } else if (!this.moving) {
      this.animFrame = 0;
      this.animTimer = 0;
    }
  }

  private wrapFix(c: number, maze: Maze): number {
    return maze.wrap(c);
  }

  eatPlankton(): void {
    this.brightness = Math.min(1, this.brightness + BRIGHTNESS_PER_PLANKTON);
  }
}

export interface InkCloud {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  timer: number;
}