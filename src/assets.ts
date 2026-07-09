/// <reference types="vite/client" />

import { TILE } from './constants';

const glimmerfinImports = import.meta.glob('../assets/glimmerfin/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const lanternjawImports = import.meta.glob('../assets/lanternjaw/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const gloamfinImports = import.meta.glob('../assets/gloamfin/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const flarefishImports = import.meta.glob('../assets/flarefish/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const sonarPulseImports = import.meta.glob('../assets/sonar-pulse/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const flareBloomImports = import.meta.glob('../assets/flare-bloom/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const trenchWallsImports = import.meta.glob('../assets/trench-walls/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

function sortedUrls(imports: Record<string, string>): string[] {
  return Object.keys(imports).sort((a, b) => {
    const na = parseInt(a.match(/(\d+)\.png$/)?.[1] || '0');
    const nb = parseInt(b.match(/(\d+)\.png$/)?.[1] || '0');
    return na - nb;
  }).map(k => imports[k]);
}

export const ASSET_URLS = {
  glimmerfin: sortedUrls(glimmerfinImports as unknown as Record<string, string>),
  lanternjaw: sortedUrls(lanternjawImports as unknown as Record<string, string>),
  gloamfin: sortedUrls(gloamfinImports as unknown as Record<string, string>),
  flarefish: sortedUrls(flarefishImports as unknown as Record<string, string>),
  sonarPulse: sortedUrls(sonarPulseImports as unknown as Record<string, string>),
  flareBloom: sortedUrls(flareBloomImports as unknown as Record<string, string>),
  trenchWalls: sortedUrls(trenchWallsImports as unknown as Record<string, string>),
};

export class AssetCache {
  images: Record<string, HTMLImageElement> = {};

  async loadAll(): Promise<void> {
    const allUrls = [
      ...ASSET_URLS.glimmerfin,
      ...ASSET_URLS.lanternjaw,
      ...ASSET_URLS.gloamfin,
      ...ASSET_URLS.flarefish,
      ...ASSET_URLS.sonarPulse,
      ...ASSET_URLS.flareBloom,
      ...ASSET_URLS.trenchWalls,
    ];
    const promises = allUrls.map(url => this.load(url));
    await Promise.all(promises);
  }

  load(url: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      if (this.images[url]) {
        resolve(this.images[url]);
        return;
      }
      const img = new Image();
      img.onload = () => {
        this.images[url] = img;
        resolve(img);
      };
      img.onerror = reject;
      img.src = url;
    });
  }

  get(url: string): HTMLImageElement {
    return this.images[url];
  }
}