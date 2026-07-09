import { AssetCache, ASSET_URLS } from './assets';
import { Maze } from './maze';
import { Player } from './player';
import { Predator } from './predators';
import { Visibility } from './visibility';
import { Renderer } from './renderer';
import { Input } from './input';
import {
  STAGE_W, STAGE_H, TILE, COLS, ROWS, MAZE_X, MAZE_Y,
  DIR, DX, DY, OPPOSITE,
  PLANKTON_SCORE, DRIFTER_SCORE, CLEAR_BONUS, STARTING_LIVES,
  SONAR_RANGE_BASE, SONAR_RANGE_MIN,
  DEPTH_SPEED_MULT, DEPTH_SPEED_CAP,
  STATE_TITLE, STATE_HOW_TO_PLAY, STATE_PLAYING, STATE_DIVE_COUNTDOWN,
  STATE_PAUSED, STATE_CLEARED, STATE_GAME_OVER,
  DRIFTER_SPEED, DRIFTER_INTERVAL, DRIFTER_DURATION,
} from './constants';

export class Game {
  assets: AssetCache;
  renderer: Renderer;
  input: Input;
  maze: Maze;
  player: Player;
  predators: Predator[];
  visibility: Visibility;

  state: string = STATE_TITLE;
  menuIndex: number = 0;
  score: number = 0;
  lives: number = STARTING_LIVES;
  depth: number = 1;
  modeLabel: string = 'TRENCH';

  gameTime: number = 0;
  diveTimer: number = 0;
  clearedTimer: number = 0;

  eaten: boolean[][] = [];
  totalPlankton: number = 0;
  eatenCount: number = 0;

  drifter: { x: number; y: number; r: number; c: number; facing: number; timer: number; active: boolean; drifterSpawnTimer: number } | null = null;

  fixedDt: number = 1 / 120;
  accumulator: number = 0;
  lastTime: number = 0;

  constructor() {
    this.assets = new AssetCache();
    this.renderer = new Renderer(this.assets);
    this.input = new Input();
    this.maze = new Maze();
    this.player = new Player(this.maze.startR, this.maze.startC);
    this.predators = [];
    this.visibility = new Visibility();
    this.initEaten();
    this.setup();
  }

  private initEaten(): void {
    this.eaten = [];
    this.eatenCount = 0;
    this.totalPlankton = 0;
    for (let r = 0; r < ROWS; r++) {
      this.eaten[r] = [];
      for (let c = 0; c < COLS; c++) {
        this.eaten[r][c] = false;
        if (this.maze.isOpen(r, c) && !this.maze.isInDen(r, c) && !this.maze.isWrapEdge(r, c)) {
          this.totalPlankton++;
        }
      }
    }
  }

  private setup(): void {
    this.predators = [
      new Predator('lure', this.maze, this.player, 0),
      new Predator('listener', this.maze, this.player, 5),
      new Predator('flarefish', this.maze, this.player, 10),
    ];
  }

  async start(): Promise<void> {
    await this.assets.loadAll();
    document.body.appendChild(this.renderer.canvas);
    this.renderer.assets = this.assets;
    this.lastTime = performance.now();
    this.loop();
  }

  private loop = (): void => {
    const now = performance.now();
    const frameDt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;
    this.accumulator += frameDt;

    this.input.update();
    this.renderer.time += frameDt;

    while (this.accumulator >= this.fixedDt) {
      this.update(this.fixedDt);
      this.accumulator -= this.fixedDt;
    }

    this.render();
    requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    switch (this.state) {
      case STATE_TITLE: this.updateTitle(dt); break;
      case STATE_HOW_TO_PLAY: this.updateHowToPlay(dt); break;
      case STATE_PLAYING: this.updatePlaying(dt); break;
      case STATE_DIVE_COUNTDOWN: this.updateDive(dt); break;
      case STATE_PAUSED: this.updatePaused(dt); break;
      case STATE_CLEARED: this.updateCleared(dt); break;
      case STATE_GAME_OVER: this.updateGameOver(dt); break;
    }
  }

  private updateTitle(dt: number): void {
    if (this.input.wasPressed('arrowup') || this.input.wasPressed('w')) {
      this.menuIndex = (this.menuIndex - 1 + 2) % 2;
    }
    if (this.input.wasPressed('arrowdown') || this.input.wasPressed('s')) {
      this.menuIndex = (this.menuIndex + 1) % 2;
    }
    if (this.input.wasPressed('enter') || this.input.wasPressed(' ')) {
      if (this.menuIndex === 0) {
        this.startGame();
      } else {
        this.state = STATE_HOW_TO_PLAY;
      }
    }
  }

  private updateHowToPlay(dt: number): void {
    if (this.input.wasPressed('escape') || this.input.wasPressed('p')) {
      this.state = STATE_TITLE;
      this.menuIndex = 0;
    }
  }

  private startGame(): void {
    this.score = 0;
    this.lives = STARTING_LIVES;
    this.depth = 1;
    this.gameTime = 0;
    this.resetTrench();
    this.state = STATE_DIVE_COUNTDOWN;
    this.diveTimer = 3;
  }

  private resetTrench(): void {
    this.maze = new Maze();
    this.player.reset(this.maze.startR, this.maze.startC);
    this.visibility.reset();
    this.initEaten();
    this.predators = [
      new Predator('lure', this.maze, this.player, 0),
      new Predator('listener', this.maze, this.player, 5),
      new Predator('flarefish', this.maze, this.player, 10),
    ];
    this.predators.forEach(p => p.setDepth(this.depth));
    this.drifter = null;
    this.renderer.sonarEffect = null;
    this.renderer.listenerSonarEffects = [];
  }

  private updatePlaying(dt: number): void {
    this.gameTime += dt;

    this.player.update(dt, this.maze);

    if (this.input.wasPressed(' ') && this.player.canSonar()) {
      this.emitSonarPulse();
    }

    if (this.input.wasPressed('shift') && this.player.canInk()) {
      this.player.emitInk();
    }

    for (const pred of this.predators) {
      pred.update(dt, this.gameTime);
    }

    this.visibility.update(dt, this.maze, this.player, this.predators);

    this.checkPlanktonEating();
    this.updateDrifter(dt);
    this.checkContact();

    if (this.input.wasPressed('escape') || this.input.wasPressed('p')) {
      this.state = STATE_PAUSED;
      this.menuIndex = 0;
    }
  }

  private emitSonarPulse(): void {
    this.player.emitSonar();
    const range = this.getSonarRange();
    this.visibility.floodSonar(this.maze, this.player.r, this.player.c, range);

    for (const pred of this.predators) {
      if (!pred.state.inDen) {
        const dist = Math.abs(pred.state.r - this.player.r) + Math.abs(pred.state.c - this.player.c);
        if (dist <= range) {
          this.visibility.markPredator(pred.state.r, pred.state.c);
          pred.onSonarPulse(this.player.r, this.player.c);
        }
      }
    }

    if (this.drifter && this.drifter.active) {
      const dist = Math.abs(this.drifter.r - this.player.r) + Math.abs(this.drifter.c - this.player.c);
      if (dist <= range) {
        this.visibility.markPredator(this.drifter.r, this.drifter.c);
      }
    }

    this.renderer.sonarEffect = { active: true, timer: 0, frame: 0, x: this.player.x, y: this.player.y };
  }

  private getSonarRange(): number {
    return Math.max(SONAR_RANGE_MIN, SONAR_RANGE_BASE - (this.depth - 1));
  }

  private checkPlanktonEating(): void {
    const r = this.player.r;
    const c = this.player.c;
    if (r >= 0 && r < ROWS && c >= 0 && c < COLS && !this.eaten[r][c]) {
      if (this.maze.isOpen(r, c) && !this.maze.isInDen(r, c) && !this.maze.isWrapEdge(r, c)) {
        this.eaten[r][c] = true;
        this.eatenCount++;
        this.score += PLANKTON_SCORE;
        this.player.eatPlankton();
      }
    }

    if (this.eatenCount >= this.totalPlankton) {
      this.score += CLEAR_BONUS;
      this.state = STATE_CLEARED;
      this.clearedTimer = 2;
    }
  }

  private updateDrifter(dt: number): void {
    if (!this.drifter) {
      this.drifter = { x: 0, y: 0, r: 0, c: 0, facing: 2, timer: 0, active: false, drifterSpawnTimer: DRIFTER_INTERVAL };
    }

    if (!this.drifter.active) {
      this.drifter.drifterSpawnTimer -= dt;
      if (this.drifter.drifterSpawnTimer <= 0) {
        this.drifter.active = true;
        this.drifter.r = this.maze.den.gateR;
        this.drifter.c = this.maze.den.gateC;
        this.drifter.x = MAZE_X + this.drifter.c * TILE + TILE / 2;
        this.drifter.y = MAZE_Y + this.drifter.r * TILE + TILE / 2;
        this.drifter.facing = 2;
        this.drifter.timer = DRIFTER_DURATION;
      }
      return;
    }

    this.drifter.timer -= dt;
    if (this.drifter.timer <= 0) {
      this.drifter.active = false;
      this.drifter.drifterSpawnTimer = DRIFTER_INTERVAL;
      return;
    }

    const dist = DRIFTER_SPEED * dt;
    const cx = MAZE_X + this.drifter.c * TILE + TILE / 2;
    const cy = MAZE_Y + this.drifter.r * TILE + TILE / 2;
    const atCenter = Math.abs(this.drifter.x - cx) < 2 && Math.abs(this.drifter.y - cy) < 2;

    if (atCenter) {
      this.drifter.x = cx;
      this.drifter.y = cy;

      const dirs = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
      const reverse = OPPOSITE[this.drifter.facing];
      let chosen = this.drifter.facing;
      for (const d of dirs) {
        if (d === reverse) continue;
        const nr = this.drifter.r + DY[d];
        let nc = this.drifter.c + DX[d];
        nc = this.maze.wrap(nc);
        if (this.maze.isOpen(nr, nc) && !this.maze.isInDen(nr, nc)) {
          chosen = d;
          break;
        }
      }
      this.drifter.facing = chosen;
      this.drifter.r += DY[chosen];
      this.drifter.c += DX[chosen];
      this.drifter.c = this.maze.wrap(this.drifter.c);
      this.drifter.x += DX[chosen] * dist;
      this.drifter.y += DY[chosen] * dist;
    } else {
      this.drifter.x += DX[this.drifter.facing] * dist;
      this.drifter.y += DY[this.drifter.facing] * dist;
      const tx = cx + DX[this.drifter.facing] * (TILE / 2);
      const ty = cy + DY[this.drifter.facing] * (TILE / 2);
      if (this.drifter.facing === 0 && this.drifter.y <= ty) this.drifter.y = ty;
      if (this.drifter.facing === 2 && this.drifter.y >= ty) this.drifter.y = ty;
      if (this.drifter.facing === 3 && this.drifter.x <= tx) this.drifter.x = tx;
      if (this.drifter.facing === 1 && this.drifter.x >= tx) this.drifter.x = tx;
    }

    if (this.drifter.x < MAZE_X) this.drifter.x += COLS * TILE;
    if (this.drifter.x > MAZE_X + COLS * TILE) this.drifter.x -= COLS * TILE;

    const pdx = Math.abs(this.drifter.x - this.player.x);
    const pdy = Math.abs(this.drifter.y - this.player.y);
    if (pdx < TILE * 0.6 && pdy < TILE * 0.6) {
      this.score += DRIFTER_SCORE;
      this.drifter.active = false;
      this.drifter.drifterSpawnTimer = DRIFTER_INTERVAL;
    }
  }

  private checkContact(): void {
    for (const pred of this.predators) {
      if (pred.checkContact()) {
        this.loseLife();
        return;
      }
    }
  }

  private loseLife(): void {
    this.lives--;
    if (this.lives <= 0) {
      this.state = STATE_GAME_OVER;
      this.menuIndex = 0;
    } else {
      this.player.reset(this.maze.startR, this.maze.startC);
      this.predators.forEach(p => p.reset());
      this.drifter = null;
      this.state = STATE_DIVE_COUNTDOWN;
      this.diveTimer = 2;
    }
  }

  private updateDive(dt: number): void {
    this.diveTimer -= dt;
    for (const pred of this.predators) {
      if (!pred.state.inDen) {
        pred.state.inDen = true;
      }
    }
    if (this.diveTimer <= 0) {
      this.state = STATE_PLAYING;
      this.gameTime = 0;
    }
  }

  private updatePaused(dt: number): void {
    if (this.input.wasPressed('arrowup') || this.input.wasPressed('w')) {
      this.menuIndex = (this.menuIndex - 1 + 3) % 3;
    }
    if (this.input.wasPressed('arrowdown') || this.input.wasPressed('s')) {
      this.menuIndex = (this.menuIndex + 1) % 3;
    }
    if (this.input.wasPressed('enter') || this.input.wasPressed(' ')) {
      if (this.menuIndex === 0) {
        this.state = STATE_PLAYING;
      } else if (this.menuIndex === 1) {
        this.startGame();
      } else {
        this.state = STATE_TITLE;
        this.menuIndex = 0;
      }
    }
    if (this.input.wasPressed('escape') || this.input.wasPressed('p')) {
      this.state = STATE_PLAYING;
    }
  }

  private updateCleared(dt: number): void {
    this.clearedTimer -= dt;
    if (this.clearedTimer <= 0) {
      this.depth++;
      this.resetTrench();
      this.state = STATE_DIVE_COUNTDOWN;
      this.diveTimer = 2;
    }
  }

  private updateGameOver(dt: number): void {
    if (this.input.wasPressed('arrowup') || this.input.wasPressed('w')) {
      this.menuIndex = (this.menuIndex - 1 + 2) % 2;
    }
    if (this.input.wasPressed('arrowdown') || this.input.wasPressed('s')) {
      this.menuIndex = (this.menuIndex + 1) % 2;
    }
    if (this.input.wasPressed('enter') || this.input.wasPressed(' ')) {
      if (this.menuIndex === 0) {
        this.startGame();
      } else {
        this.state = STATE_TITLE;
        this.menuIndex = 0;
      }
    }
  }

  private render(): void {
    const renderer = this.renderer;
    renderer.beginFrame();

    switch (this.state) {
      case STATE_TITLE:
        renderer.drawTitle(this.menuIndex);
        break;
      case STATE_HOW_TO_PLAY:
        renderer.drawHowToPlay();
        break;
      case STATE_PLAYING:
      case STATE_DIVE_COUNTDOWN:
      case STATE_PAUSED:
      case STATE_CLEARED:
        this.renderGame();
        break;
      case STATE_GAME_OVER:
        renderer.drawGameOver(this.score, this.depth, this.menuIndex);
        break;
    }
  }

  private renderGame(): void {
    const renderer = this.renderer;

    renderer.drawMaze(this.maze, this.visibility);

    renderer.drawPlankton(this.maze, this.visibility, this.eaten);

    if (this.drifter && this.drifter.active) {
      renderer.drawDrifter(this.maze, this.visibility, this.drifter.x, this.drifter.y, this.drifter.r, this.drifter.c);
    }

    renderer.drawPlayerGlow(this.player);

    for (const pred of this.predators) {
      renderer.drawPredator(pred, this.visibility);
    }

    renderer.drawPlayer(this.player);
    renderer.drawInkClouds(this.player);

    for (const pred of this.predators) {
      renderer.drawFlareEffect(pred);
    }

    renderer.drawSonarEffect();
    renderer.drawListenerSonarEffects();

    renderer.drawHUD(this.score, this.lives, this.depth, this.player, this.modeLabel);

    if (this.state === STATE_DIVE_COUNTDOWN) {
      renderer.drawDiveCountdown(this.diveTimer);
    }
    if (this.state === STATE_PAUSED) {
      renderer.drawPauseMenu(this.menuIndex);
    }
    if (this.state === STATE_CLEARED) {
      renderer.drawCleared(this.depth);
    }
  }

  updateSonarEffect(dt: number): void {
    if (this.renderer.sonarEffect && this.renderer.sonarEffect.active) {
      this.renderer.sonarEffect.timer += dt;
      this.renderer.sonarEffect.frame = Math.floor(this.renderer.sonarEffect.timer / (0.3 / 8));
      if (this.renderer.sonarEffect.frame >= 8) {
        this.renderer.sonarEffect.active = false;
      }
    }
  }
}