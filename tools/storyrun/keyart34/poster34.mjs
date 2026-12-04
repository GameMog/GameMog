// node poster.mjs <frame.png> <outdir> : Goonstown's card (wide 1280x720, icon 512, cover = the graded frame, no letters)
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const sharp = createRequire('/Users/sheed/Desktop/GameMog/GameMog-c3/package.json')('sharp');
const [src, out] = process.argv.slice(2);
const W = 1280, H = 720, SC = +(process.env.SC || 2), QY = +(process.env.Q || 90);
const Z = +(process.env.ZOOM || 1), TOP = +(process.env.TOP || 0), LEFT = +(process.env.LEFT || 0.5);
const big0 = await sharp(src).resize(Math.round(W * Z * SC), Math.round(H * Z * SC), { fit: 'cover', kernel: 'lanczos3' }).toBuffer();
const frame = await sharp(big0).extract({ left: Math.round((W * Z - W) * LEFT * SC), top: Math.round((H * Z - H) * TOP * SC), width: W * SC, height: H * SC }).modulate({ brightness: +(process.env.BR || 1.0), saturation: +(process.env.SAT || 1.06) }).sharpen({ sigma: 0.5 }).toBuffer();
// (C3.4, the owner: a photograph, not a painting: a very light sensor grain at the final resolution, mono, about 1.5 % of white)
const grain = async (buf) => { const md = await sharp(buf).metadata(); const n = Buffer.alloc(md.width * md.height); let sd = 7; for (let i = 0; i < n.length; i++) { sd = (sd * 1103515245 + 12345) >>> 0; n[i] = 128 + ((sd >>> 16) % 9) - 4; }
  return sharp(buf).composite([{ input: await sharp(n, { raw: { width: md.width, height: md.height, channels: 1 } }).png().toBuffer(), blend: 'overlay' }]).toBuffer(); };
const frameG = process.env.GRAIN === '0' ? frame : await grain(frame);
const svg = (w, h, title, kick, tag, big = 168, y = h - 96, k = SC) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w * k}" height="${h * k}" viewBox="0 0 ${w} ${h}">
<defs>
 <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0.45" stop-color="#05040A" stop-opacity="0"/><stop offset="1" stop-color="#05040A" stop-opacity="0.92"/></linearGradient>
 <linearGradient id="hd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05040A" stop-opacity="0.8"/><stop offset="0.36" stop-color="#05040A" stop-opacity="0"/></linearGradient>
 <linearGradient id="top" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05040A" stop-opacity="0.75"/><stop offset="0.22" stop-color="#05040A" stop-opacity="0"/></linearGradient>
 <linearGradient id="chrome" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="0.48" stop-color="#E6D9FF"/><stop offset="0.52" stop-color="#9C6BFF"/><stop offset="1" stop-color="#5B2FC0"/></linearGradient>
 <filter id="glow" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="${big / 14}" result="b"/><feColorMatrix in="b" type="matrix" values="0 0 0 0 0.62  0 0 0 0 0.36  0 0 0 0 1  0 0 0 0.9 0"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>
${process.env.TITLETOP ? `<rect width="100%" height="100%" fill="url(#hd)"/>` : `<rect width="100%" height="100%" fill="url(#fade)"/>`}<rect width="100%" height="100%" fill="url(#top)"/>
<text x="${w / 2}" y="${y}" text-anchor="middle" font-family="Avenir Next Condensed" font-weight="900" font-style="italic" font-size="${big}" letter-spacing="${big * 0.02}" fill="url(#chrome)" stroke="#1A0A33" stroke-width="${big / 60}" filter="url(#glow)">${title}</text>
<rect x="${w / 2 - big * 1.6}" y="${y + big * 0.16}" width="${big * 3.2}" height="${Math.max(3, big / 34)}" fill="#B98CFF"/>
<text x="${w / 2}" y="${y + big * 0.42}" text-anchor="middle" font-family="Avenir Next Condensed" font-weight="700" font-size="${big * 0.17}" letter-spacing="${big * 0.09}" fill="#F3ECFF">${kick}</text>
${tag ? `<text x="${w / 2}" y="${+(process.env.TAGY || 48)}" text-anchor="middle" font-family="Avenir Next Condensed" font-weight="600" font-size="22" letter-spacing="6" fill="#D9CCF5" opacity="0.92">${tag}</text>` : ''}
</svg>`);
const wide = await sharp(frameG).composite([{ input: svg(W, H, 'GOONSTOWN', 'YAY AREA, CA', 'ABSOLUTE CINEMA · ABSOLUTE CHAOS', +(process.env.BIG || 168), H - +(process.env.YB || 96)) }]).jpeg({ quality: QY, mozjpeg: true, chromaSubsampling: '4:4:4' }).toBuffer();
writeFileSync(out + '/wide.jpg', wide);
writeFileSync(out + '/cover.jpg', await sharp(frameG).jpeg({ quality: QY, mozjpeg: true, chromaSubsampling: '4:4:4' }).toBuffer());
const S = 512, IS = +(process.env.IS || 2), sqmd = await sharp(src).metadata(), sqs = Math.min(sqmd.width, sqmd.height), sq = await sharp(src).extract({ left: Math.max(0, Math.min(sqmd.width - sqs, Math.round(sqmd.width * +(process.env.ICX || 0.5) - sqs / 2))), top: 0, width: sqs, height: sqs }).resize(S * IS, S * IS, { kernel: 'lanczos3' }).modulate({ brightness: +(process.env.BR || 1.0), saturation: +(process.env.SAT || 1.06) }).sharpen({ sigma: 0.5 }).toBuffer();
writeFileSync(out + '/icon.jpg', await sharp(sq).composite([{ input: svg(S, S, 'GOONSTOWN', 'YAY AREA, CA', '', 84, S - 70, IS) }]).jpeg({ quality: QY, mozjpeg: true, chromaSubsampling: '4:4:4' }).toBuffer());
console.log('ok');
