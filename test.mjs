import { chromium } from 'playwright';
import { createServer } from 'http';
import { readFileSync, statSync, existsSync, mkdirSync, writeFileSync, renameSync, readdirSync } from 'fs';
import { join, extname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const distDir = join(__dirname, 'dist');
const proofDir = join(__dirname, 'proof');

const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.webm': 'video/webm',
  '.svg': 'image/svg+xml',
};

function serve(req, res) {
  let urlPath = req.url;
  const subPrefix = '/sub/path';
  if (urlPath.startsWith(subPrefix)) urlPath = urlPath.slice(subPrefix.length);
  if (urlPath === '' || urlPath === '/') urlPath = '/index.html';
  let filePath = join(distDir, urlPath);
  try {
    if (statSync(filePath).isDirectory()) filePath = join(filePath, 'index.html');
    const data = readFileSync(filePath);
    res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] || 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end('404');
  }
}

async function pressKey(page, key) {
  await page.evaluate((k) => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
  }, key);
  await page.waitForTimeout(50);
  await page.evaluate((k) => {
    window.dispatchEvent(new KeyboardEvent('keyup', { key: k, bubbles: true }));
  }, key);
  await page.waitForTimeout(50);
}

async function main() {
  const server = createServer(serve);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}/sub/path/`;
  if (!existsSync(proofDir)) mkdirSync(proofDir, { recursive: true });

  const browser = await chromium.launch({ args: ['--no-sandbox'] });

  const titlePage = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  titlePage.on('console', (msg) => { if (msg.type() === 'error') console.log(`[ERROR] ${msg.text()}`); });
  await titlePage.goto(baseUrl, { waitUntil: 'networkidle' });
  await titlePage.waitForTimeout(2000);
  const d1 = await titlePage.evaluate(() => document.querySelector('canvas').toDataURL());
  writeFileSync(join(proofDir, 'title.png'), Buffer.from(d1.replace(/^data:image\/png;base64,/, ''), 'base64'));
  console.log('Title saved');
  await titlePage.close();

  const gamePage = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  gamePage.on('console', (msg) => { if (msg.type() === 'error') console.log(`[ERROR] ${msg.text()}`); });
  await gamePage.goto(baseUrl, { waitUntil: 'networkidle' });
  await gamePage.waitForTimeout(1000);
  await pressKey(gamePage, 'Enter');
  await gamePage.waitForTimeout(4000);
  for (let i = 0; i < 4; i++) {
    await pressKey(gamePage, 'ArrowDown');
    await gamePage.waitForTimeout(300);
  }
  await pressKey(gamePage, 'ArrowRight');
  await gamePage.waitForTimeout(1000);
  const d2 = await gamePage.evaluate(() => document.querySelector('canvas').toDataURL());
  writeFileSync(join(proofDir, 'gameplay.png'), Buffer.from(d2.replace(/^data:image\/png;base64,/, ''), 'base64'));
  console.log('Gameplay saved');
  await gamePage.close();

  const goPage = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  goPage.on('console', (msg) => { if (msg.type() === 'error') console.log(`[ERROR] ${msg.text()}`); });
  await goPage.goto(baseUrl, { waitUntil: 'networkidle' });
  await goPage.waitForTimeout(1000);
  await pressKey(goPage, 'Enter');
  await goPage.waitForTimeout(4000);
  for (let i = 0; i < 10; i++) {
    await pressKey(goPage, 'ArrowDown');
    await goPage.waitForTimeout(100);
  }
  await goPage.waitForTimeout(10000);
  const d3 = await goPage.evaluate(() => document.querySelector('canvas').toDataURL());
  writeFileSync(join(proofDir, 'game-over.png'), Buffer.from(d3.replace(/^data:image\/png;base64,/, ''), 'base64'));
  console.log('Game over saved');
  await goPage.close();

  for (const [name, keys] of [['sonar', ['Enter', 'ArrowDown', 'Space']], ['hunt', ['Enter', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowRight', 'ArrowDown', 'ArrowRight', 'ArrowDown', 'ArrowRight']]]) {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      recordVideo: { dir: proofDir, size: { width: 1280, height: 720 } },
    });
    const page = await ctx.newPage();
    page.on('console', (msg) => { if (msg.type() === 'error') console.log(`[ERROR] ${msg.text()}`); });
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);
    await pressKey(page, 'Enter');
    await page.waitForTimeout(3000);
    for (const key of keys) {
      await pressKey(page, key);
      await page.waitForTimeout(500);
    }
    await page.waitForTimeout(2000);
    await ctx.close();
    const files = readdirSync(proofDir).filter(f => f.endsWith('.webm'));
    if (files.length > 0) {
      renameSync(join(proofDir, files[0]), join(proofDir, `${name}.webm`));
      console.log(`${name}.webm saved`);
    }
  }

  await browser.close();
  server.close();
  console.log('All proof artifacts saved.');
}

main().catch(err => { console.error(err); process.exit(1); });