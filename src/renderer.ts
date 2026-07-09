import { AssetCache, ASSET_URLS } from './assets';
import { Maze } from './maze';
import { Player } from './player';
import { Predator } from './predators';
import { Visibility } from './visibility';
import {
  STAGE_W, STAGE_H, TILE, COLS, ROWS, MAZE_X, MAZE_Y, HUD_TOP, HUD_BOT_Y,
  PALETTE, VIS_UNREVEALED, VIS_REMEMBERED, VIS_LIT,
  DIR, DX, DY, PLANKTON_SIZE, INK_RADIUS, SONAR_RANGE_BASE, SONAR_RANGE_MIN,
} from './constants';

export class Renderer {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  assets: AssetCache;
  scale: number = 1;
  offsetX: number = 0;
  offsetY: number = 0;
  time: number = 0;
  sonarEffect: { active: boolean; timer: number; frame: number; x: number; y: number } | null = null;
  listenerSonarEffects: { x: number; y: number; timer: number; frame: number }[] = [];

  constructor(assets: AssetCache) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = STAGE_W;
    this.canvas.height = STAGE_H;
    this.ctx = this.canvas.getContext('2d')!;
    this.ctx.imageSmoothingEnabled = false;
    this.assets = assets;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  private resize(): void {
    const sw = window.innerWidth;
    const sh = window.innerHeight;
    const sx = sw / STAGE_W;
    const sy = sh / STAGE_H;
    this.scale = Math.min(sx, sy);
    this.offsetX = (sw - STAGE_W * this.scale) / 2;
    this.offsetY = (sh - STAGE_H * this.scale) / 2;
    this.canvas.style.position = 'absolute';
    this.canvas.style.left = `${this.offsetX}px`;
    this.canvas.style.top = `${this.offsetY}px`;
    this.canvas.style.width = `${STAGE_W * this.scale}px`;
    this.canvas.style.height = `${STAGE_H * this.scale}px`;
  }

  beginFrame(): void {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, STAGE_W, STAGE_H);
  }

  drawMaze(maze: Maze, vis: Visibility): void {
    const ctx = this.ctx;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const vstate = vis.getState(r, c);
        if (vstate === VIS_UNREVEALED) {
          ctx.fillStyle = PALETTE.fog;
          ctx.fillRect(MAZE_X + c * TILE, MAZE_Y + r * TILE, TILE, TILE);
          continue;
        }

        const x = MAZE_X + c * TILE;
        const y = MAZE_Y + r * TILE;
        const isWall = maze.isWall(r, c);
        const isDenGate = maze.isDenGate(r, c);

        if (isDenGate) {
          const img = this.assets.get(ASSET_URLS.trenchWalls[18]);
          if (img) {
            ctx.globalAlpha = vstate === VIS_REMEMBERED ? 0.3 : 1;
            ctx.drawImage(img, x, y, TILE, TILE);
            ctx.globalAlpha = 1;
          }
          continue;
        }

        if (isWall) {
          const tileIdx = maze.autotile[r][c];
          if (tileIdx >= 0 && tileIdx < 16) {
            const img = this.assets.get(ASSET_URLS.trenchWalls[tileIdx]);
            if (img) {
              ctx.globalAlpha = vstate === VIS_REMEMBERED ? 0.3 : 1;
              ctx.drawImage(img, x, y, TILE, TILE);
              ctx.globalAlpha = 1;
            }
          }
        } else {
          const floorImg = this.assets.get(ASSET_URLS.trenchWalls[16]);
          if (floorImg) {
            ctx.globalAlpha = vstate === VIS_REMEMBERED ? 0.3 : 1;
            ctx.drawImage(floorImg, x, y, TILE, TILE);
            ctx.globalAlpha = 1;
          } else {
            ctx.fillStyle = PALETTE.floor;
            ctx.globalAlpha = vstate === VIS_REMEMBERED ? 0.3 : 1;
            ctx.fillRect(x, y, TILE, TILE);
            ctx.globalAlpha = 1;
          }
        }
      }
    }
  }

  drawPlankton(maze: Maze, vis: Visibility, eaten: boolean[][]): void {
    const ctx = this.ctx;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (eaten[r]?.[c]) continue;
        if (maze.isWall(r, c)) continue;
        if (maze.isInDen(r, c)) continue;
        if (maze.isWrapEdge(r, c)) continue;
        const vstate = vis.getState(r, c);
        if (vstate === VIS_UNREVEALED) continue;
        const cx = MAZE_X + c * TILE + TILE / 2;
        const cy = MAZE_Y + r * TILE + TILE / 2;
        ctx.fillStyle = PALETTE.plankton;
        ctx.globalAlpha = vstate === VIS_REMEMBERED ? 0.3 : 1;
        ctx.beginPath();
        ctx.arc(cx, cy, PLANKTON_SIZE / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }

  drawPlayerGlow(player: Player): void {
    const ctx = this.ctx;
    const g = player.brightness;
    const radius = player.visionRadius;
    const grad = ctx.createRadialGradient(player.x, player.y, 0, player.x, player.y, radius);
    grad.addColorStop(0, `rgba(70, 240, 224, ${0.08 + 0.12 * g})`);
    grad.addColorStop(0.5, `rgba(70, 240, 224, ${0.04 + 0.06 * g})`);
    grad.addColorStop(1, 'rgba(70, 240, 224, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(player.x - radius, player.y - radius, radius * 2, radius * 2);
  }

  drawPlayer(player: Player): void {
    const ctx = this.ctx;
    const facing = player.facing;
    let frameIdx: number;
    if (facing === 0) frameIdx = 2 + player.animFrame;
    else if (facing === 1) frameIdx = 6 + player.animFrame;
    else if (facing === 2) frameIdx = 0 + player.animFrame;
    else frameIdx = 4 + player.animFrame;

    const url = ASSET_URLS.glimmerfin[frameIdx];
    const img = this.assets.get(url);
    if (img) {
      const x = player.x - TILE / 2;
      const y = player.y - TILE / 2;
      ctx.drawImage(img, x, y, TILE, TILE);
    }
  }

  drawPredator(pred: Predator, vis: Visibility): void {
    const ctx = this.ctx;
    const { r, c, facing, inDen } = pred.state;
    if (inDen) return;

    const vstate = vis.getState(r, c);
    const isMarked = vis.sonarMarked.some(m => m.r === r && m.c === c);
    if (vstate === VIS_UNREVEALED && !isMarked) return;

    let frameIdx: number;
    const baseFrame = facing * 2 + pred.state.animFrame;

    if (pred.type === 'lure') {
      if (pred.state.state === 'patrol') {
        const tellFrame = 8 + (Math.floor(pred.lureTellTimer * 6) % 6);
        const url = ASSET_URLS.lanternjaw[tellFrame];
        const img = this.assets.get(url);
        if (img) {
          const x = pred.state.x - TILE / 2;
          const y = pred.state.y - TILE / 2;
          ctx.globalAlpha = vstate === VIS_REMEMBERED ? 0.3 : 1;
          ctx.drawImage(img, x, y, TILE, TILE);
          ctx.globalAlpha = 1;
        }
        return;
      }
      const url = ASSET_URLS.lanternjaw[baseFrame];
      const img = this.assets.get(url);
      if (img) {
        const x = pred.state.x - TILE / 2;
        const y = pred.state.y - TILE / 2;
        ctx.globalAlpha = vstate === VIS_REMEMBERED || (isMarked && vstate !== VIS_LIT) ? 0.5 : 1;
        ctx.drawImage(img, x, y, TILE, TILE);
        ctx.globalAlpha = 1;
      }
    } else if (pred.type === 'listener') {
      const url = ASSET_URLS.gloamfin[baseFrame];
      const img = this.assets.get(url);
      if (img) {
        const x = pred.state.x - TILE / 2;
        const y = pred.state.y - TILE / 2;
        ctx.globalAlpha = vstate === VIS_REMEMBERED || (isMarked && vstate !== VIS_LIT) ? 0.5 : 1;
        ctx.drawImage(img, x, y, TILE, TILE);
        ctx.globalAlpha = 1;
      }
    } else if (pred.type === 'flarefish') {
      const url = ASSET_URLS.flarefish[baseFrame];
      const img = this.assets.get(url);
      if (img) {
        const x = pred.state.x - TILE / 2;
        const y = pred.state.y - TILE / 2;
        ctx.globalAlpha = vstate === VIS_REMEMBERED || (isMarked && vstate !== VIS_LIT) ? 0.5 : 1;
        ctx.drawImage(img, x, y, TILE, TILE);
        ctx.globalAlpha = 1;
      }
    }
  }

  drawSonarEffect(): void {
    if (!this.sonarEffect || !this.sonarEffect.active) return;
    const ctx = this.ctx;
    const frame = Math.min(7, this.sonarEffect.frame);
    const url = ASSET_URLS.sonarPulse[frame];
    const img = this.assets.get(url);
    if (img) {
      const size = 128 + frame * 16;
      const x = this.sonarEffect.x - size / 2;
      const y = this.sonarEffect.y - size / 2;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.imageSmoothingEnabled = true;
      ctx.globalAlpha = 1 - frame / 10;
      ctx.drawImage(img, x, y, size, size);
      ctx.restore();
      ctx.imageSmoothingEnabled = false;
    }
  }

  drawListenerSonarEffects(): void {
    const ctx = this.ctx;
    for (const effect of this.listenerSonarEffects) {
      const frame = Math.min(7, effect.frame);
      const url = ASSET_URLS.sonarPulse[frame];
      const img = this.assets.get(url);
      if (img) {
        const size = 128 + frame * 16;
        const x = effect.x - size / 2;
        const y = effect.y - size / 2;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.imageSmoothingEnabled = true;
        ctx.globalAlpha = 1 - frame / 10;
        ctx.drawImage(img, x, y, size, size);
        ctx.restore();
        ctx.imageSmoothingEnabled = false;
      }
    }
  }

  drawFlareEffect(pred: Predator): void {
    const ctx = this.ctx;
    if (pred.flareCharging) {
      const frame = Math.min(2, Math.floor(pred.flareChargeTimer / 0.5 * 3));
      const url = ASSET_URLS.flareBloom[frame];
      const img = this.assets.get(url);
      if (img) {
        const size = 192;
        const x = pred.state.x - size / 2;
        const y = pred.state.y - size / 2;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.imageSmoothingEnabled = true;
        ctx.globalAlpha = 0.5 + frame * 0.2;
        ctx.drawImage(img, x, y, size, size);
        ctx.restore();
        ctx.imageSmoothingEnabled = false;
      }
    } else if (pred.flareBloomTimer < 1 && pred.flareBloomTimer > 0) {
      const frame = Math.min(7, pred.flareBloomPhase);
      const url = ASSET_URLS.flareBloom[frame];
      const img = this.assets.get(url);
      if (img) {
        const size = 192;
        const x = pred.state.x - size / 2;
        const y = pred.state.y - size / 2;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.imageSmoothingEnabled = true;
        ctx.globalAlpha = 0.8;
        ctx.drawImage(img, x, y, size, size);
        ctx.restore();
        ctx.imageSmoothingEnabled = false;
      }
    }
  }

  drawInkClouds(player: Player): void {
    const ctx = this.ctx;
    for (const cloud of player.inkClouds) {
      const grad = ctx.createRadialGradient(cloud.x, cloud.y, 0, cloud.x, cloud.y, cloud.radius);
      grad.addColorStop(0, 'rgba(11, 10, 31, 0.8)');
      grad.addColorStop(0.6, 'rgba(11, 10, 31, 0.6)');
      grad.addColorStop(1, 'rgba(11, 10, 31, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cloud.x, cloud.y, cloud.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawHUD(score: number, lives: number, depth: number, player: Player, modeLabel: string): void {
    const ctx = this.ctx;

    ctx.fillStyle = PALETTE.fog;
    ctx.fillRect(0, 0, STAGE_W, HUD_TOP);
    ctx.fillRect(0, HUD_BOT_Y, STAGE_W, STAGE_H - HUD_BOT_Y);

    const font = '48px monospace';
    ctx.font = font;
    ctx.fillStyle = PALETTE.text;
    ctx.textBaseline = 'top';
    ctx.fillText(`${score}`, 16, 16);

    ctx.font = '16px monospace';
    ctx.fillStyle = PALETTE.textDim;
    ctx.textAlign = 'right';
    ctx.fillText(modeLabel, STAGE_W - 16, 8);

    ctx.textAlign = 'left';
    ctx.font = '16px monospace';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('LIVES', 16, HUD_BOT_Y + 8);
    for (let i = 0; i < lives; i++) {
      ctx.fillStyle = PALETTE.player;
      ctx.fillRect(80 + i * 24, HUD_BOT_Y + 12, 16, 16);
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`DEPTH ${depth}`, STAGE_W - 16, HUD_BOT_Y + 8);

    const gaugeY = HUD_BOT_Y + 36;
    const gaugeW = 120;
    const gaugeH = 8;

    ctx.textAlign = 'left';
    ctx.font = '12px monospace';
    ctx.fillStyle = PALETTE.textDim;
    ctx.fillText('SONAR', 16, gaugeY - 14);
    ctx.fillStyle = PALETTE.textDim;
    ctx.strokeStyle = PALETTE.textDim;
    ctx.lineWidth = 1;
    ctx.strokeRect(16, gaugeY, gaugeW, gaugeH);
    const sonarPct = 1 - (player.sonarCooldown / 3.5);
    ctx.fillStyle = PALETTE.sonar;
    ctx.fillRect(16, gaugeY, gaugeW * sonarPct, gaugeH);

    ctx.fillText('INK', 160, gaugeY - 14);
    ctx.strokeStyle = PALETTE.textDim;
    ctx.strokeRect(160, gaugeY, gaugeW, gaugeH);
    const inkPct = 1 - (player.inkCooldown / 8);
    ctx.fillStyle = PALETTE.ink;
    ctx.fillRect(160, gaugeY, gaugeW * inkPct, gaugeH);
  }

  drawTitle(menuIndex: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = PALETTE.fog;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '72px monospace';
    ctx.fillStyle = PALETTE.player;
    ctx.fillText('FATHOM', STAGE_W / 2, 180);

    ctx.font = '24px monospace';
    ctx.fillStyle = PALETTE.textDim;
    ctx.fillText('HUNT IN THE DARK', STAGE_W / 2, 250);

    const items = ['DIVE', 'HOW TO PLAY'];
    for (let i = 0; i < items.length; i++) {
      const y = 380 + i * 60;
      ctx.font = '28px monospace';
      if (i === menuIndex) {
        ctx.fillStyle = PALETTE.sonar;
        ctx.fillText(`> ${items[i]} <`, STAGE_W / 2, y);
      } else {
        ctx.fillStyle = PALETTE.text;
        ctx.fillText(items[i], STAGE_W / 2, y);
      }
    }

    ctx.font = '14px monospace';
    ctx.fillStyle = PALETTE.textDim;
    ctx.fillText('ARROWS/WASD Move | SPACE Sonar | SHIFT Ink | ESC/PAUSE Pause', STAGE_W / 2, 580);
  }

  drawHowToPlay(): void {
    const ctx = this.ctx;
    ctx.fillStyle = PALETTE.fog;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '36px monospace';
    ctx.fillStyle = PALETTE.player;
    ctx.fillText('HOW TO PLAY', STAGE_W / 2, 60);

    const lines = [
      'Navigate the dark trench eating plankton to score.',
      'Your light reveals only what is in direct line of sight.',
      'Sonar (SPACE) floods through corridors, revealing around corners.',
      'But sonar attracts the Listener, who hunts by sound.',
      '',
      'PREDATORS:',
      '  Lure (#ffd166) - drawn to your light. Go dim or use ink.',
      '  Listener (#c46bff) - hears sonar. Juke it at corners.',
      '  Flarefish (#ff7a59) - flares blind you. Hide before the bloom.',
      '',
      'Ink (SHIFT) blinds the Lure and Flarefish but not the Listener.',
      'Clear all plankton to descend to the next trench.',
      '',
      'Press ESC to return to menu.',
    ];

    ctx.font = '16px monospace';
    ctx.fillStyle = PALETTE.text;
    lines.forEach((line, i) => {
      ctx.fillText(line, STAGE_W / 2, 130 + i * 26);
    });
  }

  drawPauseMenu(menuIndex: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(3, 6, 12, 0.8)';
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '48px monospace';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('PAUSED', STAGE_W / 2, 200);

    const items = ['RESUME', 'RESTART', 'QUIT TO MENU'];
    for (let i = 0; i < items.length; i++) {
      const y = 320 + i * 60;
      ctx.font = '24px monospace';
      if (i === menuIndex) {
        ctx.fillStyle = PALETTE.sonar;
        ctx.fillText(`> ${items[i]} <`, STAGE_W / 2, y);
      } else {
        ctx.fillStyle = PALETTE.text;
        ctx.fillText(items[i], STAGE_W / 2, y);
      }
    }
  }

  drawDiveCountdown(timer: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(3, 6, 12, 0.5)';
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '64px monospace';
    ctx.fillStyle = PALETTE.sonar;
    const count = Math.ceil(timer);
    ctx.fillText(count > 0 ? `DIVE ${count}` : 'DIVE!', STAGE_W / 2, STAGE_H / 2);
  }

  drawCleared(depth: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(3, 6, 12, 0.7)';
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '48px monospace';
    ctx.fillStyle = PALETTE.sonar;
    ctx.fillText(`DEPTH ${depth} CLEARED`, STAGE_W / 2, STAGE_H / 2);
  }

  drawGameOver(score: number, depth: number, menuIndex: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = PALETTE.fog;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '64px monospace';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('GAME OVER', STAGE_W / 2, 180);

    ctx.font = '28px monospace';
    ctx.fillStyle = PALETTE.player;
    ctx.fillText(`SCORE: ${score}`, STAGE_W / 2, 280);

    ctx.fillStyle = PALETTE.textDim;
    ctx.fillText(`DEPTH: ${depth}`, STAGE_W / 2, 330);

    const items = ['PLAY AGAIN', 'MENU'];
    for (let i = 0; i < items.length; i++) {
      const y = 440 + i * 60;
      ctx.font = '24px monospace';
      if (i === menuIndex) {
        ctx.fillStyle = PALETTE.sonar;
        ctx.fillText(`> ${items[i]} <`, STAGE_W / 2, y);
      } else {
        ctx.fillStyle = PALETTE.text;
        ctx.fillText(items[i], STAGE_W / 2, y);
      }
    }
  }

  drawDrifter(maze: Maze, vis: Visibility, x: number, y: number, r: number, c: number): void {
    const vstate = vis.getState(r, c);
    if (vstate === VIS_UNREVEALED) return;
    const ctx = this.ctx;
    ctx.fillStyle = PALETTE.plankton;
    ctx.globalAlpha = vstate === VIS_REMEMBERED ? 0.3 : 1;
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.fill();
    const grad = ctx.createRadialGradient(x, y, 0, x, y, 20);
    grad.addColorStop(0, 'rgba(184, 245, 200, 0.3)');
    grad.addColorStop(1, 'rgba(184, 245, 200, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}