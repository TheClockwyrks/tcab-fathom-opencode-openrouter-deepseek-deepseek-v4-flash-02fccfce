import { COLS, ROWS, DIR, OPPOSITE } from './constants';

export class Maze {
  walls: number[][];
  autotile: number[][];
  wrapRow: number;
  den: { r1: number; r2: number; c1: number; c2: number; gateR: number; gateC: number };
  startR: number;
  startC: number;

  constructor() {
    this.walls = [];
    this.autotile = [];
    this.wrapRow = 12;
    this.den = { r1: 8, r2: 9, c1: 16, c2: 19, gateR: 7, gateC: 17 };
    this.startR = 13;
    this.startC = 17;
    this.build();
  }

  isWall(r: number, c: number): boolean {
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return true;
    return this.walls[r][c] === 1;
  }

  isOpen(r: number, c: number): boolean {
    return !this.isWall(r, c);
  }

  isInDen(r: number, c: number): boolean {
    return r >= this.den.r1 && r <= this.den.r2 && c >= this.den.c1 && c <= this.den.c2;
  }

  isDenGate(r: number, c: number): boolean {
    return r === this.den.gateR && c === this.den.gateC;
  }

  isWrapEdge(r: number, c: number): boolean {
    return r === this.wrapRow && (c === 0 || c === COLS - 1);
  }

  wrap(c: number): number {
    if (c < 0) return COLS - 1;
    if (c >= COLS) return 0;
    return c;
  }

  private build(): void {
    this.walls = [];
    for (let r = 0; r < ROWS; r++) {
      this.walls[r] = [];
      for (let c = 0; c < COLS; c++) {
        this.walls[r][c] = 1;
      }
    }

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        this.walls[r][c] = this.isBorder(r, c) ? 1 : 0;
      }
    }

    this.carveMaze();

    this.walls[this.den.gateR][this.den.gateC] = 0;

    for (let r = this.den.r1; r <= this.den.r2; r++) {
      for (let c = this.den.c1; c <= this.den.c2; c++) {
        this.walls[r][c] = 0;
      }
    }

    this.walls[this.wrapRow][0] = 0;
    this.walls[this.wrapRow][COLS - 1] = 0;

    this.computeAutotile();
  }

  private isBorder(r: number, c: number): boolean {
    return r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1;
  }

  private carveMaze(): void {
    const mid = Math.floor(COLS / 2);

    const carveRow = (r: number, cols: number[]) => {
      for (const c of cols) {
        if (c >= 0 && c < COLS) {
          this.walls[r][c] = 0;
        }
      }
    };

    const carveCol = (c: number, rows: number[]) => {
      for (const r of rows) {
        if (r >= 0 && r < ROWS) {
          this.walls[r][c] = 0;
        }
      }
    };

    const addSym = (c: number): number[] => {
      if (c === mid) return [c];
      const mirror = COLS - 1 - c;
      if (mirror === c) return [c];
      return [c, mirror];
    };

    const symCarveRow = (r: number, c: number) => {
      const cols = addSym(c);
      for (const col of cols) {
        if (r >= 0 && r < ROWS && col >= 0 && col < COLS) {
          this.walls[r][col] = 0;
        }
      }
    };

    const symCarveCol = (c: number, r: number) => {
      const cols = addSym(c);
      for (const col of cols) {
        if (r >= 0 && r < ROWS && col >= 0 && col < COLS) {
          this.walls[r][col] = 0;
        }
      }
    };

    for (let r = 2; r < ROWS - 1; r += 2) {
      for (let c = 2; c < mid; c += 2) {
        symCarveRow(r, c);
      }
    }

    for (let r = 2; r < ROWS - 1; r += 2) {
      for (let c = 2; c < mid; c += 2) {
        const dir = Math.random() < 0.5 ? 0 : 1;
        if (dir === 0 && r + 1 < ROWS - 1) {
          symCarveRow(r + 1, c);
        } else if (dir === 1) {
          symCarveRow(r, c + 1);
        }
      }
    }

    for (let r = 3; r < ROWS - 1; r += 2) {
      for (let c = 2; c < mid; c += 2) {
        if (Math.random() < 0.6) {
          symCarveRow(r, c);
        }
      }
    }

    for (let r = 2; r < ROWS - 1; r += 2) {
      for (let c = 3; c < mid; c += 2) {
        if (Math.random() < 0.6) {
          symCarveRow(r, c);
        }
      }
    }

    for (let r = 2; r < ROWS - 1; r++) {
      if (r === this.den.r1 || r === this.den.r2 || r === this.den.gateR) continue;
      if (Math.random() < 0.25) {
        const c = 2 + Math.floor(Math.random() * (mid - 2));
        if (c >= 2 && c < mid) {
          const cols = addSym(c);
          for (const col of cols) {
            const isOpenAbove = r > 0 && this.walls[r - 1][col] === 0;
            const isOpenBelow = r < ROWS - 1 && this.walls[r + 1][col] === 0;
            if (isOpenAbove && isOpenBelow) {
              const isOpenLeft = col > 0 && this.walls[r][col - 1] === 0;
              const isOpenRight = col < COLS - 1 && this.walls[r][col + 1] === 0;
              if (!isOpenLeft && !isOpenRight) {
                this.walls[r][col] = 0;
              }
            }
          }
        }
      }
    }

    for (let r = 2; r < ROWS - 1; r++) {
      if (r === this.den.r1 || r === this.den.r2 || r === this.den.gateR) continue;
      if (r === this.wrapRow) continue;
      for (let c = 2; c < mid; c++) {
        if (Math.random() < 0.15) {
          const cols = addSym(c);
          for (const col of cols) {
            this.walls[r][col] = 0;
          }
        }
      }
    }

    const connectDen = () => {
      let found = false;
      for (let c = this.den.c1; c <= this.den.c2; c++) {
        if (this.walls[this.den.gateR][c] === 0) continue;
        const above = this.den.gateR - 1;
        if (above >= 1 && this.walls[above][c] === 0) {
          this.walls[this.den.gateR][c] = 0;
          found = true;
          break;
        }
      }
      if (!found) {
        this.walls[this.den.gateR][this.den.gateC] = 0;
      }
    };
    connectDen();

    this.ensureConnectivity();
    this.removeDeadEnds();
    this.ensureOpenNeighbors();
  }

  private ensureConnectivity(): void {
    const visited: boolean[][] = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
    const stack: [number, number][] = [];
    let startR = -1, startC = -1;
    for (let r = 1; r < ROWS - 1; r++) {
      for (let c = 1; c < COLS - 1; c++) {
        if (this.walls[r][c] === 0) {
          startR = r; startC = c; break;
        }
      }
      if (startR >= 0) break;
    }
    if (startR < 0) return;
    stack.push([startR, startC]);
    visited[startR][startC] = true;
    while (stack.length > 0) {
      const [r, c] = stack.pop()!;
      for (let d = 0; d < 4; d++) {
        const nr = r + (d === 0 ? -1 : d === 2 ? 1 : 0);
        const nc = c + (d === 1 ? 1 : d === 3 ? -1 : 0);
        if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && !visited[nr][nc] && this.walls[nr][nc] === 0) {
          visited[nr][nc] = true;
          stack.push([nr, nc]);
        }
      }
    }

    for (let r = 1; r < ROWS - 1; r++) {
      for (let c = 1; c < COLS - 1; c++) {
        if (this.walls[r][c] === 0 && !visited[r][c]) {
          const dirs = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
          for (const d of dirs) {
            const nr = r + (d === 0 ? -1 : d === 2 ? 1 : 0);
            const nc = c + (d === 1 ? 1 : d === 3 ? -1 : 0);
            if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && visited[nr][nc]) {
              this.walls[r][c] = 0;
              visited[r][c] = true;
              break;
            }
          }
        }
      }
    }
  }

  private removeDeadEnds(): void {
    let changed = true;
    while (changed) {
      changed = false;
      for (let r = 1; r < ROWS - 1; r++) {
        for (let c = 1; c < COLS - 1; c++) {
          if (this.walls[r][c] === 0 && !this.isInDen(r, c)) {
            const openNeighbors = this.countOpenNeighbors(r, c);
            if (openNeighbors <= 1) {
              this.walls[r][c] = 1;
              changed = true;
            }
          }
        }
      }
    }
  }

  private ensureOpenNeighbors(): void {
    for (let r = 1; r < ROWS - 1; r++) {
      for (let c = 1; c < COLS - 1; c++) {
        if (this.walls[r][c] === 0 && !this.isInDen(r, c)) {
          const openNeighbors = this.countOpenNeighbors(r, c);
          if (openNeighbors < 2) {
            const dirs = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
            for (const d of dirs) {
              const nr = r + (d === 0 ? -1 : d === 2 ? 1 : 0);
              const nc = c + (d === 1 ? 1 : d === 3 ? -1 : 0);
              if (nr >= 1 && nr < ROWS - 1 && nc >= 1 && nc < COLS - 1 && this.walls[nr][nc] === 1) {
                this.walls[nr][nc] = 0;
                const nn = this.countOpenNeighbors(nr, nc);
                if (nn >= 2) break;
                else this.walls[nr][nc] = 1;
              }
            }
          }
        }
      }
    }
  }

  private countOpenNeighbors(r: number, c: number): number {
    let count = 0;
    for (let d = 0; d < 4; d++) {
      const nr = r + (d === 0 ? -1 : d === 2 ? 1 : 0);
      const nc = c + (d === 1 ? 1 : d === 3 ? -1 : 0);
      if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && this.walls[nr][nc] === 0) {
        count++;
      }
    }
    return count;
  }

  computeAutotile(): void {
    this.autotile = [];
    for (let r = 0; r < ROWS; r++) {
      this.autotile[r] = [];
      for (let c = 0; c < COLS; c++) {
        if (this.walls[r][c] === 1) {
          let mask = 0;
          if (r > 0 && this.walls[r - 1][c] === 1) mask |= 1;
          if (c < COLS - 1 && this.walls[r][c + 1] === 1) mask |= 2;
          if (r < ROWS - 1 && this.walls[r + 1][c] === 1) mask |= 4;
          if (c > 0 && this.walls[r][c - 1] === 1) mask |= 8;
          this.autotile[r][c] = mask;
        } else {
          this.autotile[r][c] = -1;
        }
      }
    }
  }
}