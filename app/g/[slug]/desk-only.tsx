'use client';
import { useEffect, useState } from 'react';
import { OOM_KEY } from './play-frame';

/**
 * A story world on a phone or tablet. Until 29 Nov a phone got a note in the frame's place ("Play anyway on this
 * phone"); now a phone plays as a computer does, with the page's normal Play (on an iPhone the frame then takes the
 * screen itself, ./play-frame.tsx). A short note stays under the frame only where the world is likely to be too heavy:
 * a device that says it has 3 GB of memory or less (navigator.deviceMemory, where the browser tells), or a tab where
 * Mog City already ran out of memory and reloaded (sessionStorage `mc.oom`, ./play-frame.tsx OOM_KEY), with the link to
 * take to a computer (Copy link, and Send link where the device has a share sheet). Arcade worlds never come here
 * (app/g/[slug]/custom-page.tsx wraps only a story world's frame).
 *
 * A phone here is a touch screen with no hover, the device and not the window's width. Until the browser has said
 * which it is (the server's HTML and the first paint), the frame's place holds the art alone, so the city is never
 * started before the page knows where it runs.
 */
export const DESK_ONLY_NOTE = 'Mog City worlds are heavy, and this device may not have the memory for this one: it can run slowly or reload the page. It plays best on a desktop or laptop.';
export const DESK_ONLY_QUERY = '(hover: none) and (pointer: coarse)';

/** Whether this device is likely too weak for a story world: its memory (where the browser says), or a reload already. */
function weakDevice(): boolean {
  try { if (sessionStorage.getItem(OOM_KEY) === '1') return true; } catch { /* storage blocked: by memory alone */ }
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return typeof mem === 'number' && mem > 0 && mem <= 3;
}

export function DeskOnly({ title, poster, children }: { title: string; poster: React.ReactNode; children: React.ReactNode }) {
  const [phone, setPhone] = useState<boolean | null>(null);
  const [weak, setWeak] = useState(false);
  useEffect(() => {
    const m = matchMedia(DESK_ONLY_QUERY);
    const f = () => setPhone(m.matches);
    f();
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  useEffect(() => {
    if (!phone) return;
    const f = () => setWeak(weakDevice());
    f();
    // (Mog City saying, in this very view, that it ran out of memory: ./play-frame.tsx)
    addEventListener('gamemog:oom', f);
    return () => removeEventListener('gamemog:oom', f);
  }, [phone]);
  if (phone === null) {
    return (
      // (data-desk-only: the page's Play brings this into view and asks no full screen, ./play-frame.tsx startPlay)
      <div id="play" className="gframe" data-desk-only="1">
        <div className="poster" data-hide="0" aria-hidden>{poster}</div>
      </div>
    );
  }
  return <>{children}{phone && weak && <DeskOnlyCard title={title} />}</>;
}

function DeskOnlyCard({ title }: { title: string }) {
  const [said, setSaid] = useState<string | null>(null);
  const [share, setShare] = useState(false);
  useEffect(() => { setShare(typeof navigator.share === 'function'); }, []);
  const url = () => location.origin + location.pathname;
  async function copy() {
    setSaid((await copyText(url())) ? 'Link copied' : 'Copy the address above');
  }
  async function send() {
    try { await navigator.share({ title, url: url() }); } catch { /* closed, or refused: nothing to say */ }
  }
  return (
    <div className="panel gdesk" role="note" data-desk-only-note style={{ marginTop: 12 }}>
      <p className="gdesk-title">This phone may struggle with {title}</p>
      <p className="gdesk-text">{DESK_ONLY_NOTE}</p>
      <div className="gdesk-row">
        <button type="button" className="btn outline" onClick={copy} aria-live="polite">{said ?? 'Copy link'}</button>
        {share && <button type="button" className="btn outline" onClick={send}>Send link</button>}
      </div>
    </div>
  );
}

/** The link on the clipboard: the async clipboard where there is one, else the old way (as app/create/generation.tsx). */
async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* the old way */ }
  try {
    const t = document.createElement('textarea');
    t.value = text; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.top = '0'; t.style.opacity = '0';
    document.body.appendChild(t); t.select();
    const ok = document.execCommand('copy');
    t.remove();
    return ok;
  } catch { return false; }
}
