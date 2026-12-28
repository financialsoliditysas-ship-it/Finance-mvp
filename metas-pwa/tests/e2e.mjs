import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const server = process.env.PREVIEW_URL ? null : await createServer({ server: { host: '127.0.0.1', port: 0 } });
if (server) await server.listen();
const url = process.env.PREVIEW_URL || server.resolvedUrls.local[0];
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
let page = await context.newPage();
const money = value => `$\u00a0${new Intl.NumberFormat('es-CO').format(value)}`;
async function openForm(command) { await page.getByRole('button', { name: command }).click(); }
async function save() { await page.getByRole('button', { name: 'Guardar', exact: true }).click(); }
async function amounts(available, reserved, spent) {
  const data = await page.evaluate(async () => new Promise((resolve, reject) => {
    const req = indexedDB.open('metas-preview-db');
    req.onsuccess = () => {
      const get = req.result.transaction('items').objectStore('items').get('data');
      get.onsuccess = () => resolve(get.result);
      get.onerror = () => reject(get.error);
    };
    req.onerror = () => reject(req.error);
  }));
  const moves = data.movements;
  const income = moves.filter(m => m.kind === 'income').reduce((n, m) => n + m.amount, 0);
  const reserve = moves.filter(m => m.kind === 'reserve').reduce((n, m) => n + m.amount, 0);
  const expenses = moves.filter(m => m.kind === 'expense').reduce((n, m) => n + m.amount, 0);
  const fromGoals = moves.filter(m => m.kind === 'expense' && m.goalId).reduce((n, m) => n + m.amount, 0);
  const fromAvailable = expenses - fromGoals;
  assert.deepEqual([income - reserve - fromAvailable, reserve - fromGoals, expenses], [available, reserved, spent]);
  return data;
}
try {
  await page.goto(url, { waitUntil: 'networkidle' });
  await openForm('Registrar ingreso');
  await page.getByLabel('Monto', { exact: true }).fill('300000');
  await page.getByLabel('Descripción').fill('Ingreso de prueba');
  await save();
  await page.waitForTimeout(300);
  await amounts(300000, 0, 0);
  console.log('Paso 1: disponible 300000');

  await page.getByRole('button', { name: 'Metas', exact: true }).click();
  await openForm('Nueva meta');
  await page.getByLabel('Nombre de la meta').fill('Ropa');
  await page.getByLabel('Monto objetivo').fill('200000');
  await save();
  await page.getByRole('button', { name: 'Hoy', exact: true }).click();
  await openForm('Apartar dinero');
  await page.getByLabel('Monto', { exact: true }).fill('120000');
  await save();
  await page.waitForTimeout(300);
  await amounts(180000, 120000, 0);
  assert.equal(await page.getByRole('progressbar', { name: 'Avance de la meta' }).innerText(), '60%');
  console.log('Paso 2: disponible 180000, reservado 120000, gastado 0');

  await openForm('Registrar gasto');
  await page.getByLabel('Monto', { exact: true }).fill('80000');
  await page.getByLabel('Descripción').fill('Compra de ropa');
  await page.getByLabel('Categoría').selectOption({ label: 'Ropa' });
  await page.getByLabel('Origen del dinero').selectOption({ index: 1 });
  await save();
  await page.waitForTimeout(300);
  let data = await amounts(180000, 40000, 80000);
  assert.equal(await page.getByRole('progressbar', { name: 'Avance de la meta' }).innerText(), '60%');
  assert.equal(data.movements.filter(m => m.kind === 'expense').length, 1);
  console.log('Paso 3: disponible 180000, reservado 40000, gastado 80000');

  await page.getByRole('button', { name: /Compra de ropa/ }).click();
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL/nwAAAABJRU5ErkJggg==', 'base64');
  await page.locator('input[type=file]').setInputFiles({ name: 'recibo-prueba.png', mimeType: 'image/png', buffer: png });
  await page.waitForTimeout(300);
  data = await amounts(180000, 40000, 80000);
  assert.equal(data.movements.filter(m => m.kind === 'expense').length, 1);
  assert.equal(await page.getByAltText('Recibo adjunto').count(), 1);
  console.log('Paso 4: un solo gasto y foto visible, saldos sin cambios');

  await page.close();
  page = await context.newPage();
  await page.goto(url, { waitUntil: 'networkidle' });
  data = await amounts(180000, 40000, 80000);
  assert.equal(data.movements.filter(m => m.kind === 'expense').length, 1);
  await page.getByRole('button', { name: /Compra de ropa/ }).click();
  await page.getByAltText('Recibo adjunto').waitFor();
  console.log('Paso 5 en navegador de desarrollo: datos y foto persisten tras cerrar/reabrir pestaña');
  await page.getByRole('button', { name: 'Volver' }).click();

  await mkdir('screenshots', { recursive: true });
  await page.screenshot({ path: 'screenshots/01-hoy.png', fullPage: true });
  await page.getByRole('button', { name: 'Metas', exact: true }).click();
  assert.equal(await page.getByRole('progressbar', { name: 'Avance de la meta' }).innerText(), '60%');
  await page.screenshot({ path: 'screenshots/02-metas.png', fullPage: true });
  await page.getByRole('button', { name: 'Mi mes', exact: true }).click();
  await page.screenshot({ path: 'screenshots/03-mi-mes.png' });
} finally {
  await browser.close();
  if (server) await server.close();
}
