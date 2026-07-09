export class Input {
  keys: Set<string> = new Set();
  justPressed: Set<string> = new Set();
  private prevKeys: Set<string> = new Set();

  constructor() {
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.key.toLowerCase());
      if (e.key === ' ') e.preventDefault();
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });
  }

  update(): void {
    this.justPressed.clear();
    for (const k of this.keys) {
      if (!this.prevKeys.has(k)) {
        this.justPressed.add(k);
      }
    }
    this.prevKeys = new Set(this.keys);
  }

  isDown(key: string): boolean {
    return this.keys.has(key.toLowerCase());
  }

  wasPressed(key: string): boolean {
    return this.justPressed.has(key.toLowerCase());
  }

  get dir(): number | null {
    if (this.isDown('arrowup') || this.isDown('w')) return 0;
    if (this.isDown('arrowright') || this.isDown('d')) return 1;
    if (this.isDown('arrowdown') || this.isDown('s')) return 2;
    if (this.isDown('arrowleft') || this.isDown('a')) return 3;
    return null;
  }
}