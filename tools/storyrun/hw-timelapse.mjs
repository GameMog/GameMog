#!/usr/bin/env node
// Hotel Week: a day on Geary St in stills, the clock (wagmi/storyrun/clock.js) set hour by hour, one screenshot each.
//   node tools/storyrun/hw-timelapse.mjs <base url> <out prefix> [--phone] [--port 9473] [--hours 2,6,6.7,7.5,12.5,17,18,19,19.75,20.75,23]
import { launch } from './hw-probe.mjs';
const a = process.argv.slice(2), base = a[0], out = a[1];
const opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const hours = String(opt('hours', '2,6,6.7,7.5,12.5,17,18,19,19.75,20.75,23')).split(',').map(Number);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const page = await launch({ port: +opt('port', 9473) });
await page.phone(a.includes('--phone'));
await page.send('Page.navigate', { url: `${base}/?city=sf&pack=/tools/storyrun/test-packs/hotel-week-tod.json&nogate&trailer=0&autocard=1&nosave` });
for (let i = 0; i < 120; i++) { await sleep(1000); try { if (await page.eval('!!(window.WAGMI && WAGMI.ready && WAGMI.hwClock && WAGMI.mission && WAGMI.mission.phase)')) break; } catch {} }
await sleep(6000);
for (const h of hours) {
  const r = await page.eval(`(() => { const C = WAGMI.hwClock; C.stop(); C.set(${h}); __NYC_APP.selectTime('clock'); C.apply(true); WAGMI.hwPhone && WAGMI.hwPhone.glance(3); return C.text() + ' ' + __NYC_APP.lightingSystem.activePresetId + ' fog:' + __NYC_APP.lightingSystem.fogPreset; })()`);
  await sleep(2600);
  const f = `${out}-${String(h).replace('.', '_')}.png`; await page.shot(f); console.log(r, f);
}
page.close(); process.exit(0);
