export const STAGE_W = 1280;
export const STAGE_H = 720;
export const TILE = 32;
export const COLS = 36;
export const ROWS = 18;
export const MAZE_X = 64;
export const MAZE_Y = 80;
export const MAZE_W = COLS * TILE;
export const MAZE_H = ROWS * TILE;

export const HUD_TOP = 80;
export const HUD_BOT_Y = 656;

export const PLAYER_SPEED = 128;
export const VISION_BASE = 96;
export const VISION_MAX = 160;
export const SONAR_RANGE_BASE = 9;
export const SONAR_COOLDOWN = 3.5;
export const INK_COOLDOWN = 8;
export const INK_RADIUS = 80;
export const INK_DURATION = 3;
export const BRIGHTNESS_PER_PLANKTON = 0.34;
export const BRIGHTNESS_HALF_LIFE = 0.9;
export const PLANKTON_SIZE = 6;
export const DRIFTER_SPEED = 64;
export const DRIFTER_INTERVAL = 25;
export const DRIFTER_DURATION = 12;
export const DRIFTER_SCORE = 200;
export const PLANKTON_SCORE = 10;
export const CLEAR_BONUS = 500;
export const STARTING_LIVES = 3;
export const DEPTH_SPEED_MULT = 0.08;
export const DEPTH_SPEED_CAP = 1.4;
export const SONAR_RANGE_MIN = 5;

export const PALETTE = {
  fog: '#03060c',
  floor: '#0a1422',
  wall: '#16293d',
  rim: '#24506b',
  player: '#46f0e0',
  plankton: '#b8f5c8',
  sonar: '#5ef2ff',
  lure: '#ffd166',
  listener: '#c46bff',
  flarefish: '#ff7a59',
  ink: '#0b0a1f',
  text: '#e6edf3',
  textDim: '#8a94a6',
};

export const DIR = { N: 0, E: 1, S: 2, W: 3 } as const;
export const DX = [0, 1, 0, -1];
export const DY = [-1, 0, 1, 0];
export const OPPOSITE = [2, 3, 0, 1];

export const VIS_UNREVEALED = 0;
export const VIS_REMEMBERED = 1;
export const VIS_LIT = 2;

export const STATE_TITLE = 'title';
export const STATE_HOW_TO_PLAY = 'howtoplay';
export const STATE_PLAYING = 'playing';
export const STATE_DIVE_COUNTDOWN = 'dive';
export const STATE_PAUSED = 'paused';
export const STATE_CLEARED = 'cleared';
export const STATE_GAME_OVER = 'gameover';