// Hotel Week: the seen people's Character Forge sheets (sheets/<id>.json) and the whole cast's voices. Every person is
// invented. Jake's body is a private, stylised model made with his real-life counterpart's consent (HotelWeek/BRIEF.md
// decision 3): like Mandi's, it is never in this repo, and this sheet only documents the look for the pack's gate.
// Everyone else is forged from their sheet (node scripts/forge/forge.mjs <out> storykit/showcase/hotel-week/sheets/<id>.json).
// Run from the GameMog checkout:
//   node storykit/showcase/hotel-week/sheets.mjs
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
const HERE = 'storykit/showcase/hotel-week/sheets';

const FACE = {
  jaw: 'average', cheeks: 'average', cheekbones: 'average', faceWidth: 'average',
  nose: { width: 'average', length: 'average', tip: 'average', bridge: 'straight' }, browRidge: 'average',
  chin: { projection: 'average', length: 'average', width: 'average' }, eyes: 'brown', brows: { color: 'dark-brown', weight: 'average' },
  eyeShape: 'average', eyeBags: 'none', mouth: { lips: 'average', width: 'average', cupidsBow: 'average', corners: 'neutral' },
  ears: { size: 'average', angle: 'flat' }, skull: { shape: 'oval' }, forehead: 'average', faceLength: 'average',
};
const merge = (a, b) => { const o = { ...a }; for (const [k, v] of Object.entries(b || {})) o[k] = v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object' ? merge(a[k], v) : v; return o; };
const person = (p) => ({
  id: p.id, name: p.name, role: p.role, logline: p.logline,
  identity: { age: p.age, body: p.body, presentation: p.body === 'female' ? 'woman' : 'man', heightCm: p.height, build: p.build },
  heritage: { note: p.note || 'invented person', blend: p.blend, skin: p.skin },
  face: merge(FACE, p.face), hair: p.hair, facialHair: { style: p.beard || 'none' }, wardrobe: p.wardrobe,
  ...(p.props ? { props: p.props } : {}),
  posture: p.posture, personality: p.personality, voice: { id: `${p.id}-v1`, ...p.voiceSheet },
});
const M = (frame, weight, muscle) => ({ frame, weight, muscle });

export const SHEETS = [
  person({ id: 'jake', name: 'Jake', role: 'Hotel Guy: a tech founder who booked a week in a hotel to play a game', note: 'a stylised original model; the body is private',
    logline: 'Waited thirteen years for one game. Booked seven nights. Went out for vegetables.',
    age: 48, body: 'male', height: 178, build: M('medium', 'average', 'average'), blend: { african: 0.0, asian: 0.0, european: 1.0 },
    skin: { tone: 'light-medium', undertone: 'warm', makeup: 'none', lipTint: 'natural' }, face: { eyes: 'brown', mouth: { corners: 'up' } },
    hair: { style: 'side-part', color: 'dark-brown', greying: 0.15 }, beard: 'stubble',
    wardrobe: { top: { item: 'tee', color: '#2F2F31' }, bottom: { item: 'trousers', color: '#232325' }, shoes: { item: 'white-sneakers', color: '#C9CCD1' } },
    props: [{ kind: 'glasses', color: '#111111' }],
    posture: { stance: 'relaxed', pace: 'quick', gestures: 'pushes his glasses up when he is about to disagree', idle: 'shift', walk: 'walk' },
    personality: { traits: ['quick', 'dry', 'reasonable', 'decent'], speech: 'quick and dry; says "okay" before he disagrees' },
    voiceSheet: { description: 'a quick dry baritone-tenor, reasonable, a laugh under it', pitch: 'mid', rate: 'quick' } }),
  person({ id: 'dana', name: 'Dana', role: "Jake's wife (a placeholder name)", logline: 'Funny, exact, unsentimental. Teases him to tell him the truth.',
    age: 41, body: 'female', height: 168, build: M('medium', 'slim', 'average'), blend: { african: 0.1, asian: 0.3, european: 0.6 },
    skin: { tone: 'light-medium', undertone: 'warm', makeup: 'natural', lipTint: 'rose' }, face: { cheekbones: 'high', eyeShape: 'almond', mouth: { corners: 'up' } },
    hair: { style: 'bun', color: 'dark-brown' },
    wardrobe: { top: { item: 'long-sleeve', color: '#C9B79C' }, bottom: { item: 'jeans', color: '#3B4C66', pattern: 'denim' }, shoes: { item: 'white-sneakers', color: '#F4F4F0' } },
    posture: { stance: 'upright', pace: 'steady', gestures: 'counts on her fingers; points with a pencil', idle: 'arms', walk: 'walk' },
    personality: { traits: ['funny', 'precise', 'independent', 'unsentimental'], speech: 'quick, exact, teasing' },
    voiceSheet: { description: 'a warm quick alto, dry and exact', pitch: 'mid', rate: 'quick' } }),
  person({ id: 'doug', name: 'Det. Doug', role: 'Det. Doug, a veteran task-force detective who runs the city on arrangements',
    logline: 'Twenty-two years on the streets. Knows everyone, charms everyone, owns a few.',
    age: 48, body: 'male', height: 191, build: M('broad', 'stocky', 'strong'), blend: { african: 0.0, asian: 0.0, european: 1.0 },
    skin: { tone: 'light', undertone: 'warm', makeup: 'none', lipTint: 'natural' }, face: { jaw: 'square', browRidge: 'strong', eyes: 'grey-blue', eyeBags: 'light', mouth: { corners: 'up' } },
    hair: { style: 'short', color: 'dark-brown', greying: 0.35 }, beard: 'none',
    wardrobe: { top: { item: 'suit-jacket', color: '#3A3F46' }, bottom: { item: 'trousers', color: '#2A2D33' }, shoes: { item: 'dress', color: '#1B1A19' } },
    posture: { stance: 'proud', pace: 'slow', gestures: 'two fingers off the wheel; a hand on your shoulder', idle: 'arms', walk: 'walkCool' },
    personality: { traits: ['charming', 'observant', 'patient', 'ruthless'], speech: 'an unhurried baritone; questions he knows the answers to' },
    voiceSheet: { description: 'an unhurried warm baritone, amused, never loud', pitch: 'low', rate: 'slow' } }),
  person({ id: 'victor', name: 'Victor', role: 'Victor Reyes, who owns Reyes Market in the Tenderloin', logline: 'Few words, long memory. Writes everything down.',
    age: 71, body: 'male', height: 168, build: M('small', 'slim', 'average'), blend: { african: 0.1, asian: 0.1, european: 0.8 },
    skin: { tone: 'tan', undertone: 'olive', makeup: 'none', lipTint: 'natural' }, face: { eyeBags: 'heavy', mouth: { lips: 'thin', corners: 'down' } },
    hair: { style: 'balding', color: 'grey' }, beard: 'moustache',
    wardrobe: { top: { item: 'long-sleeve', color: '#6B7A5E' }, bottom: { item: 'trousers', color: '#4A4238' }, shoes: { item: 'dress', color: '#3B2A1E' } },
    props: [{ kind: 'glasses' }],
    posture: { stance: 'stooped', pace: 'slow', gestures: 'taps the counter once', idle: 'arms', walk: 'walk' },
    personality: { traits: ['laconic', 'stubborn', 'brave', 'dry'], speech: 'few words, long pauses' },
    voiceSheet: { description: 'an old man, quiet and dry, a slight rasp', pitch: 'mid-low', rate: 'slow' } }),
  person({ id: 'mercer', name: 'Mercer', role: "Ray Mercer, an officer on Doug's task force, coming apart", logline: 'Impulsive, sweating, always explaining. Two kids.',
    age: 41, body: 'male', height: 183, build: M('broad', 'heavy', 'strong'), blend: { african: 0.0, asian: 0.0, european: 1.0 },
    skin: { tone: 'light', undertone: 'warm', makeup: 'none', lipTint: 'natural' }, face: { jaw: 'heavy', browRidge: 'strong', eyeBags: 'heavy' },
    hair: { style: 'buzz', color: 'brown' }, beard: 'stubble',
    wardrobe: { top: { item: 'hoodie', color: '#2B2D30' }, bottom: { item: 'jeans', color: '#2A3443', pattern: 'denim' }, shoes: { item: 'work-boots', color: '#2B241E' } },
    posture: { stance: 'guarded', pace: 'restless', gestures: 'wipes his face with his palm', idle: 'shift', walk: 'walkHeavy' },
    personality: { traits: ['impulsive', 'paranoid', 'frightened', 'talkative'], speech: 'fast, sweating, explaining' },
    voiceSheet: { description: 'a fast nervous tenor, breathless', pitch: 'mid', rate: 'quick' } }),
  person({ id: 'kessler', name: 'Kessler', role: "one of Doug's task force, the robbery's lookout", logline: 'Short, hard, quiet. Holds rooms.',
    age: 36, body: 'male', height: 172, build: M('medium', 'average', 'strong'), blend: { african: 0.0, asian: 0.0, european: 1.0 },
    skin: { tone: 'light', undertone: 'neutral', makeup: 'none', lipTint: 'natural' }, face: { jaw: 'square' },
    hair: { style: 'buzz', color: 'blonde' }, beard: 'none',
    wardrobe: { top: { item: 'puffer-coat', color: '#1D2023' }, bottom: { item: 'trousers', color: '#1D2023' }, shoes: { item: 'work-boots', color: '#1B1A19' } },
    posture: { stance: 'guarded', pace: 'steady', gestures: 'none', idle: 'arms', walk: 'walkHeavy' },
    personality: { traits: ['cold', 'loyal to Doug'], speech: 'clipped orders' },
    voiceSheet: { description: 'a flat hard voice, clipped', pitch: 'mid-low', rate: 'steady' } }),
  // (Goonstown C3, the owner's cast decision: Jay, Mandi's ex (Mandi's Revenge), in Boyd's place as THE WHEEL, never masked;
  // his body Mandi's Revenge's Jay (cast/bodies/jay.glb, BODY_OF boyd). The id stays 'boyd' so every staged line keeps its
  // place; the name the player reads and hears is Jay)
  person({ id: 'boyd', name: 'Jay', role: "Jenna's ex; the Goon Squad's wheelman under Chief Che", logline: 'Drives the car behind the car. Never wears the mask: he wants her to see him.',
    age: 39, body: 'male', height: 186, build: M('broad', 'average', 'athletic'), blend: { african: 0.6, asian: 0.0, european: 0.4 },
    skin: { tone: 'brown', undertone: 'warm', makeup: 'none', lipTint: 'natural' }, face: { jaw: 'square' },
    hair: { style: 'shaved', color: 'black' }, beard: 'short-boxed',
    wardrobe: { top: { item: 'puffer-coat', color: '#2E3B2C' }, bottom: { item: 'trousers', color: '#1F2421' }, shoes: { item: 'work-boots', color: '#1B1A19' } },
    posture: { stance: 'guarded', pace: 'steady', gestures: 'none', idle: 'arms', walk: 'walkHeavy' },
    personality: { traits: ['loyal', 'blunt'], speech: 'few flat words' },
    voiceSheet: { description: 'a deep blunt voice', pitch: 'low', rate: 'steady' } }),
  person({ id: 'price', name: 'Price', role: 'Nolan Price, investor and city contractor: a safer San Francisco',
    logline: 'Polished and warm at a distance. Never finishes a threat.',
    age: 56, body: 'male', height: 182, build: M('medium', 'slim', 'average'), blend: { african: 0.0, asian: 0.0, european: 1.0 },
    skin: { tone: 'light-medium', undertone: 'warm', makeup: 'none', lipTint: 'natural' }, face: { cheekbones: 'high', eyes: 'blue', mouth: { corners: 'up' } },
    hair: { style: 'swept-back', color: 'grey' },
    wardrobe: { top: { item: 'suit-jacket', color: '#1E2A44' }, bottom: { item: 'suit-trousers', color: '#1E2A44' }, shoes: { item: 'dress', color: '#3B2A1E' } },
    posture: { stance: 'upright', pace: 'steady', gestures: 'a hand on every elbow', idle: 'idle', walk: 'walkCool' },
    personality: { traits: ['polished', 'warm', 'evasive', 'ambitious'], speech: 'smooth; trails off before the threat' },
    voiceSheet: { description: 'a polished warm baritone, a politician', pitch: 'mid-low', rate: 'steady' } }),
  person({ id: 'park', name: 'Park', role: 'Inspector Elena Park, who is looking into the task force', logline: 'Verifies everything. Promises nothing she cannot deliver.',
    age: 45, body: 'female', height: 165, build: M('small', 'slim', 'average'), blend: { african: 0.0, asian: 1.0, european: 0.0 },
    skin: { tone: 'light-medium', undertone: 'neutral', makeup: 'none', lipTint: 'natural' }, face: { eyeShape: 'almond', mouth: { lips: 'thin' } },
    hair: { style: 'bob-tucked', color: 'black' },
    wardrobe: { top: { item: 'overcoat', color: '#6F6E69' }, bottom: { item: 'trousers', color: '#2A2A2C' }, shoes: { item: 'dress', color: '#111111' } },
    posture: { stance: 'upright', pace: 'steady', gestures: 'lays things out in rows', idle: 'arms', walk: 'walk' },
    personality: { traits: ['precise', 'dry', 'patient', 'tired'], speech: 'precise and dry' },
    voiceSheet: { description: 'a precise dry alto, level', pitch: 'mid-low', rate: 'steady' } }),
  person({ id: 'ruiz', name: 'Ruiz', role: 'Officer Mateo Ruiz, a young officer who owes Doug his career', logline: 'Quiet. "Sir" as a reflex.',
    age: 26, body: 'male', height: 175, build: M('medium', 'slim', 'athletic'), blend: { african: 0.15, asian: 0.15, european: 0.7 },
    skin: { tone: 'tan', undertone: 'warm', makeup: 'none', lipTint: 'natural' }, face: { mouth: { corners: 'down' } },
    hair: { style: 'short', color: 'black' }, beard: 'none',
    wardrobe: { top: { item: 'uniform-jacket', color: '#1C2333' }, bottom: { item: 'trousers', color: '#1C2333' }, shoes: { item: 'dress', color: '#111111' } },
    posture: { stance: 'guarded', pace: 'steady', gestures: 'hands in pockets so they do not shake', idle: 'arms', walk: 'walk' },
    personality: { traits: ['quiet', 'loyal', 'ashamed', 'brave'], speech: 'quiet; "sir"' },
    voiceSheet: { description: 'a quiet young tenor, polite', pitch: 'mid', rate: 'steady' } }),
  person({ id: 'priya', name: 'Priya', role: "Mega Corp Inc.'s finance lead", logline: 'Talks with total authority, often on mute.',
    age: 37, body: 'female', height: 160, build: M('small', 'average', 'average'), blend: { african: 0.0, asian: 1.0, european: 0.0 },
    skin: { tone: 'medium', undertone: 'warm', makeup: 'natural', lipTint: 'berry' }, face: { eyeShape: 'almond' },
    hair: { style: 'long-straight', color: 'black' },
    wardrobe: { top: { item: 'long-sleeve', color: '#2F4858' }, bottom: { item: 'trousers', color: '#1F2421' }, shoes: { item: 'dress', color: '#111111' } },
    posture: { stance: 'upright', pace: 'quick', gestures: 'counts on her pen', idle: 'idle', walk: 'walk' },
    personality: { traits: ['confident', 'quick'], speech: 'brisk' },
    voiceSheet: { description: 'a brisk confident alto', pitch: 'mid', rate: 'quick' } }),
  person({ id: 'marcus', name: 'Marcus', role: "Mega Corp Inc.'s COO, a dad", logline: 'Runs the meeting; his kid runs his phone.',
    age: 45, body: 'male', height: 184, build: M('medium', 'average', 'average'), blend: { african: 1.0, asian: 0.0, european: 0.0 },
    skin: { tone: 'dark-brown', undertone: 'warm', makeup: 'none', lipTint: 'natural' }, face: { mouth: { corners: 'up' } },
    hair: { style: 'short-twists', color: 'black' }, beard: 'short-boxed',
    wardrobe: { top: { item: 'long-sleeve', color: '#7D8B99' }, bottom: { item: 'trousers', color: '#2A2D33' }, shoes: { item: 'dress', color: '#3B2A1E' } },
    posture: { stance: 'relaxed', pace: 'steady', gestures: 'leans back to laugh', idle: 'idle', walk: 'walk' },
    personality: { traits: ['warm', 'teasing'], speech: 'easy and amused' },
    voiceSheet: { description: 'an easy amused baritone', pitch: 'mid-low', rate: 'steady' } }),
  person({ id: 'hoang', name: 'Hoang', role: 'Mr. Hoang, who runs the noodle counter on Larkin', logline: 'Has never let Doug pay. His hands shake.',
    age: 66, body: 'male', height: 163, build: M('small', 'slim', 'average'), blend: { african: 0.0, asian: 1.0, european: 0.0 },
    skin: { tone: 'light-medium', undertone: 'warm', makeup: 'none', lipTint: 'natural' }, face: { eyeShape: 'almond', eyeBags: 'light' },
    hair: { style: 'short', color: 'grey' },
    wardrobe: { top: { item: 'chef-jacket', color: '#F2F0EA' }, bottom: { item: 'trousers', color: '#2A2A2C' }, shoes: { item: 'dress', color: '#111111' } },
    posture: { stance: 'stooped', pace: 'quick', gestures: 'both hands round yours', idle: 'idle', walk: 'walk' },
    personality: { traits: ['hospitable', 'afraid', 'proud'], speech: 'short, warm, careful' },
    voiceSheet: { description: 'an older man, warm and careful', pitch: 'mid', rate: 'steady' } }),
  person({ id: 'teo', name: 'Teo', role: 'a bike courier, nineteen, in the wrong color jacket', logline: 'In the wrong place in the wrong jacket.',
    age: 19, body: 'male', height: 170, build: M('small', 'thin', 'athletic'), blend: { african: 0.5, asian: 0.0, european: 0.5 },
    skin: { tone: 'tan', undertone: 'warm', makeup: 'none', lipTint: 'natural' }, face: {},
    hair: { style: 'curls', color: 'black' },
    wardrobe: { top: { item: 'hoodie', color: '#C23B22' }, bottom: { item: 'track-pants', color: '#1F1F22' }, shoes: { item: 'white-sneakers', color: '#F4F4F0' } },
    posture: { stance: 'guarded', pace: 'quick', gestures: 'none', idle: 'shift', walk: 'walk' },
    personality: { traits: ['scared', 'silent'], speech: 'says nothing' },
    voiceSheet: { description: 'a young man, silent', pitch: 'mid', rate: 'quick' } }),
  person({ id: 'auntie', name: 'Auntie', role: 'runs the body shop under the freeway', logline: 'Makes every decision the way she prices a repair.',
    age: 60, body: 'female', height: 163, build: M('medium', 'heavy', 'average'), blend: { african: 0.1, asian: 0.2, european: 0.7 },
    skin: { tone: 'tan', undertone: 'olive', makeup: 'none', lipTint: 'natural' }, face: { eyeBags: 'light', mouth: { corners: 'down' } },
    hair: { style: 'bun', color: 'grey' },
    wardrobe: { top: { item: 'overalls', color: '#3D4A57', accent: '#9A9A9A' }, bottom: { item: 'loose-trousers', color: '#3D4A57' }, shoes: { item: 'work-boots', color: '#3B2F25' } },
    props: [{ kind: 'glasses' }],
    posture: { stance: 'upright', pace: 'slow', gestures: 'reading glasses down, then up', idle: 'arms', walk: 'walk' },
    personality: { traits: ['shrewd', 'unsentimental', 'fair'], speech: 'flat, final' },
    voiceSheet: { description: 'a flat low older woman, final', pitch: 'low', rate: 'slow' } }),
  person({ id: 'sal', name: 'Sal', role: 'works at the body shop; big and slow', logline: 'Asks the obvious question, always.',
    age: 34, body: 'male', height: 194, build: M('broad', 'heavy', 'strong'), blend: { african: 0.0, asian: 0.0, european: 1.0 },
    skin: { tone: 'light', undertone: 'warm', makeup: 'none', lipTint: 'natural' }, face: { jaw: 'heavy' },
    hair: { style: 'shaved', color: 'brown' }, beard: 'full-trimmed',
    wardrobe: { top: { item: 'overalls', color: '#5B5F63', accent: '#2B2B2B' }, bottom: { item: 'loose-trousers', color: '#5B5F63' }, shoes: { item: 'work-boots', color: '#3B2F25' } },
    posture: { stance: 'slouched', pace: 'slow', gestures: 'none', idle: 'arms', walk: 'walkHeavy' },
    personality: { traits: ['slow', 'literal'], speech: 'one word at a time' },
    voiceSheet: { description: 'a slow heavy bass', pitch: 'low', rate: 'slow' } }),
  person({ id: 'junie', name: 'Junie', role: 'nineteen, works at the body shop; a fan', logline: "Hotel Guy is his lock screen.",
    age: 19, body: 'male', height: 176, build: M('small', 'thin', 'average'), blend: { african: 0.3, asian: 0.3, european: 0.4 },
    skin: { tone: 'tan', undertone: 'warm', makeup: 'none', lipTint: 'natural' }, face: { mouth: { corners: 'up' } },
    hair: { style: 'short-twists', color: 'black' },
    wardrobe: { top: { item: 'hoodie', color: '#4C6A92' }, bottom: { item: 'ripped-jeans', color: '#3B4C66', pattern: 'denim' }, shoes: { item: 'white-sneakers', color: '#F4F4F0' } },
    props: [{ kind: 'phone' }],
    posture: { stance: 'relaxed', pace: 'restless', gestures: 'holds the phone up to everything', idle: 'phone', walk: 'walk' },
    personality: { traits: ['excitable', 'kind', 'online'], speech: 'fast and delighted' },
    voiceSheet: { description: 'a fast delighted young tenor', pitch: 'mid', rate: 'quick' } }),
  person({ id: 'rosa', name: 'Rosa', role: 'runs the flower shop next to Reyes Market', logline: 'Wants a safe street. Wants to stop paying for one.',
    age: 52, body: 'female', height: 158, build: M('small', 'average', 'average'), blend: { african: 0.1, asian: 0.15, european: 0.75 },
    skin: { tone: 'tan', undertone: 'warm', makeup: 'natural', lipTint: 'rose' }, face: { mouth: { corners: 'up' } },
    hair: { style: 'ponytail', color: 'black', greying: 0.2 },
    wardrobe: { top: { item: 'long-sleeve', color: '#7E9C6B' }, bottom: { item: 'jeans', color: '#3B4C66', pattern: 'denim' }, shoes: { item: 'work-boots', color: '#3B2F25' } },
    posture: { stance: 'upright', pace: 'quick', gestures: 'wipes her hands on her apron', idle: 'arms', walk: 'walk' },
    personality: { traits: ['brave', 'practical', 'funny'], speech: 'plain and quick' },
    voiceSheet: { description: 'a plain quick alto', pitch: 'mid', rate: 'quick' } }),
  person({ id: 'advocate', name: 'Brandt', role: 'Ms. Brandt, a civil-rights advocate at the hearing', logline: 'Asks who checks the checkers.',
    age: 38, body: 'female', height: 172, build: M('medium', 'slim', 'average'), blend: { african: 1.0, asian: 0.0, european: 0.0 },
    skin: { tone: 'brown', undertone: 'warm', makeup: 'natural', lipTint: 'berry' }, face: { cheekbones: 'high' },
    hair: { style: 'locs', color: 'black' },
    wardrobe: { top: { item: 'suit-jacket', color: '#5A3A4A' }, bottom: { item: 'trousers', color: '#2A2A2C' }, shoes: { item: 'dress', color: '#111111' } },
    posture: { stance: 'upright', pace: 'steady', gestures: 'one finger on the table', idle: 'arms', walk: 'walk' },
    personality: { traits: ['clear', 'firm'], speech: 'clear and firm' },
    voiceSheet: { description: 'a clear firm mezzo', pitch: 'mid', rate: 'steady' } }),
  person({ id: 'ocampo', name: 'Ocampo', role: "Mr. Ocampo, the Clift's night clerk", logline: 'Asks Room 1412 how long now, every night.',
    age: 63, body: 'male', height: 166, build: M('small', 'average', 'average'), blend: { african: 0.0, asian: 1.0, european: 0.0 },
    skin: { tone: 'light-medium', undertone: 'warm', makeup: 'none', lipTint: 'natural' }, face: { eyeBags: 'light', mouth: { corners: 'up' } },
    hair: { style: 'side-part', color: 'grey' },
    wardrobe: { top: { item: 'suit-jacket', color: '#3A2A2E' }, bottom: { item: 'suit-trousers', color: '#2A2A2C' }, shoes: { item: 'dress', color: '#111111' } },
    props: [{ kind: 'glasses' }],
    posture: { stance: 'upright', pace: 'slow', gestures: 'glasses up on his forehead', idle: 'idle', walk: 'walk' },
    personality: { traits: ['kind', 'wry', 'discreet'], speech: 'wry and gentle' },
    voiceSheet: { description: 'an older man, wry and gentle', pitch: 'mid', rate: 'slow' } }),
];

// (Goonstown, the owner 2 Dec: Jensen Wong, CEO of Mega Corp, Jake's company: Jensen Return's Jensen under a new name, his
// sheet and body as that world has them (storykit/showcase/jensen-heist/sheets/jensen.json, public/storykit/cast/hand/
// jh-jensen.glb). He hands Jake the purple supercar in Act III)
{ const J = JSON.parse(readFileSync(new URL('../jensen-heist/sheets/jensen.json', import.meta.url), 'utf8'));
  SHEETS.push({ ...J, id: 'jensen', name: 'Jensen Wong', role: 'CEO of Mega Corp, Jake\'s company', logline: 'The black leather jacket, the grin, a garage under his own tower; gives without asking, which is its own kind of leash.' }); }

// (Goonstown Phase C, the story bible: Mandi Reyes is Mandi's Revenge's Mandi, her sheet and look as that world has them
// (storykit/showcase/mandis-revenge/sheets/mandi.json: the open white fox coat, the sunglasses, the heels; the owner's
// look, 2 Dec "keep mandi's coat open"); her body is that world's private one)
{ const Md = JSON.parse(readFileSync(new URL('../mandis-revenge/sheets/mandi.json', import.meta.url), 'utf8'));
  SHEETS.push({ ...Md, id: 'mandi', name: 'Jenna', role: "a getaway driver from out of town; Victor Reyes's granddaughter", logline: 'An open white fur coat in June, sunglasses at night. Calls Jake "Hotel". Shoots tyres, never people.' }); }
// (the Goon Squad's muscle: Duke Duquette, forged on HotelWeek's standard human, a former college lineman, huge through the
// chest and gut; worn in the story under a black quilted puffer and a balaclava with a cartoon grin)
SHEETS.push(person({ id: 'duke', name: 'Duke', role: "the Goon Squad's muscle", logline: 'The happiest man in any fight. Calls everyone champ. Leaves a trail of sunflower-seed shells.',
  age: 33, body: 'male', height: 196, build: M('medium', 'heavy', 'average'), blend: { african: 0.35, asian: 0, european: 0.65 }, skin: { tone: 'medium', undertone: 'warm', makeup: 'none', lipTint: 'natural' },
  face: { jaw: 'heavy', cheeks: 'full', browRidge: 'strong', mouth: { width: 'wide', corners: 'up' } }, hair: { style: 'shaved', color: 'black' }, beard: 'stubble',
  wardrobe: { top: { item: 'puffer-coat', color: '#121416' }, bottom: { item: 'track-pants', color: '#17181B' }, shoes: { item: 'work-boots', color: '#1A1510' } },
  posture: { stance: 'upright', pace: 'steady', gestures: 'big open hands, a grin', idle: 'arms', walk: 'walkHeavy' }, personality: { traits: ['jovial', 'enormous', 'loyal'], speech: 'a big friendly bass, laughs mid-line' },
  voiceSheet: { description: 'a big happy bass that laughs mid-line', pitch: 'low', rate: 'steady' } }));

// (Goonstown C2: Lucy Navarro, Mandi's best friend, Chief of Staff and SVP Strategy at Mega Corp: forged on HotelWeek's
// standard human (HotelWeek/cast/standard/sheets/lucy.json, the same identity): a sharp ivory suit over a black shell, a sleek
// black bob, a gold watch; her identity is her competence, no costume cues. Her body is a private one)
SHEETS.push(person({ id: 'lucy', name: 'Lucy Navarro', role: "Mega Corp's Chief of Staff; Jenna's best friend", logline: 'Two things, always two. Gets more polite as she gets angrier. The most powerful person in most rooms, and knows it.',
  age: 35, body: 'female', height: 168, build: M('medium', 'slim', 'athletic'), blend: { african: 0.04, asian: 0.26, european: 0.7 }, skin: { tone: 'medium', undertone: 'warm', makeup: 'natural', lipTint: 'natural' },
  face: { cheeks: 'hollow', cheekbones: 'high', faceWidth: 'narrow', eyeShape: 'almond', mouth: { lips: 'full', cupidsBow: 'defined' } }, hair: { style: 'short-curly', color: 'black' },
  wardrobe: { top: { item: 'suit-jacket', color: '#ECE8DF' }, bottom: { item: 'loose-trousers', color: '#ECE8DF' }, shoes: { item: 'dress', color: '#111111' } },
  posture: { stance: 'upright', pace: 'steady', gestures: "still hands; counts on her fingers when she says 'two things'", idle: 'idle', walk: 'walk' }, personality: { traits: ['precise', 'dry', 'loyal'], speech: 'precise and fast, a boardroom cadence; softer for Jenna only' },
  voiceSheet: { description: 'a crisp quick polished alto, mid-thirties', pitch: 'mid', rate: 'quick' } }));

// (Goonstown C3: Jay's crew, the women in white. Invented people, attractive and tastefully dressed, rated M and non-explicit:
// black quilted puffers, work gloves, dark cargos, and a white knit three-hole balaclava worn on the job. Bodies w1-w3 by the
// faces pass (cast/bodies/w*-t2). Voices: cast by the owner on ElevenLabs; the blocks below are placeholders only)
SHEETS.push(person({ id: 'w1', name: 'Whiteout', role: "Jay's driver; Nia Adeyemi", logline: 'Reads every sign out loud. Drives in front, never behind. Will not follow anyone the wrong way.',
  age: 31, body: 'female', height: 175, build: M('medium', 'slim', 'athletic'), blend: { african: 0.9, asian: 0, european: 0.1 }, skin: { tone: 'deep', undertone: 'warm', makeup: 'natural', lipTint: 'natural' },
  face: { cheekbones: 'high', eyeShape: 'almond' }, hair: { style: 'buzz', color: 'platinum' },
  wardrobe: { top: { item: 'puffer-coat', color: '#121416' }, bottom: { item: 'cargo-pants', color: '#1E2024' }, shoes: { item: 'work-boots', color: '#1A1510' } },
  posture: { stance: 'upright', pace: 'steady', gestures: 'none; both hands on the wheel', idle: 'idle', walk: 'walk' }, personality: { traits: ['calm', 'exact', 'proud'], speech: 'few level words, a driver calling a road' },
  voiceSheet: { description: 'a low level alto, early thirties, flat calm', pitch: 'low', rate: 'steady' } }));
SHEETS.push(person({ id: 'w2', name: 'Rocky', role: "Jay's fighter; Roxanne Kapoor", logline: 'From where Jenna is from. The only one in the city who fights like her. Grins through it.',
  age: 28, body: 'female', height: 170, build: M('medium', 'slim', 'athletic'), blend: { african: 0.05, asian: 0.85, european: 0.1 }, skin: { tone: 'tan', undertone: 'warm', makeup: 'natural', lipTint: 'natural' },
  face: { cheekbones: 'high', eyeShape: 'almond', mouth: { lips: 'full' } }, hair: { style: 'ponytail', color: 'black' },
  wardrobe: { top: { item: 'puffer-coat', color: '#121416' }, bottom: { item: 'cargo-pants', color: '#1E2024' }, shoes: { item: 'work-boots', color: '#1A1510' } },
  posture: { stance: 'upright', pace: 'quick', gestures: 'rolls her shoulders before she moves', idle: 'idle', walk: 'walk' }, personality: { traits: ['cocky', 'quick', 'fair'], speech: 'quick, a grin in it' },
  voiceSheet: { description: 'a quick bright alto with a grin, late twenties', pitch: 'mid', rate: 'quick' } }));
SHEETS.push(person({ id: 'w3', name: 'Stitch', role: "Jay's medic and bookkeeper; Wren Halloran", logline: 'Patches the men and counts the stitches. Keeps the coins, and the book of who got one.',
  age: 34, body: 'female', height: 172, build: M('medium', 'slim', 'average'), blend: { african: 0, asian: 0, european: 1 }, skin: { tone: 'light', undertone: 'cool', makeup: 'natural', lipTint: 'natural' },
  face: { cheekbones: 'high', faceWidth: 'narrow', eyeShape: 'almond' }, hair: { style: 'slicked', color: 'auburn' },
  wardrobe: { top: { item: 'puffer-coat', color: '#121416' }, bottom: { item: 'cargo-pants', color: '#1E2024' }, shoes: { item: 'work-boots', color: '#1A1510' } },
  posture: { stance: 'upright', pace: 'steady', gestures: 'still; turns a coin over her knuckles', idle: 'idle', walk: 'walk' }, personality: { traits: ['precise', 'cool', 'tired of men'], speech: 'precise and unhurried' },
  voiceSheet: { description: 'a precise cool mezzo, mid-thirties, unhurried', pitch: 'mid-low', rate: 'steady' } }));

// every voice (seen people's, and the four heard and never seen). Kokoro blends, standard American, no real person.
export const VOICES = {
  jake: { id: 'jake-v1', blend: { am_eric: 0.6, am_liam: 0.4 }, speed: 1.06, pitch: -0.2, description: 'a man near fifty, quick and dry, reasonable, a laugh under it; standard American' },
  dana: { id: 'dana-v1', blend: { af_heart: 0.5, af_sarah: 0.5 }, speed: 1.04, pitch: -0.3, description: 'a woman around forty, a warm quick alto, dry and exact, teasing' },
  doug: { id: 'doug-v1', blend: { am_onyx: 0.6, am_michael: 0.4 }, speed: 0.92, pitch: -0.8, description: 'a big man near fifty, an unhurried warm baritone, amused; never loud until he is' },
  victor: { id: 'victor-v1', blend: { am_santa: 0.6, am_adam: 0.4 }, speed: 0.88, pitch: -0.4, description: 'an old man, quiet and dry, a slight rasp, long pauses' },
  mercer: { id: 'mercer-v1', blend: { am_puck: 0.6, am_fenrir: 0.4 }, speed: 1.14, pitch: 0.2, description: 'a man around forty, a fast nervous tenor, breathless, always explaining' },
  'masked-man': { id: 'masked-man-v1', blend: { am_puck: 0.5, am_fenrir: 0.5 }, speed: 1.1, pitch: -0.6, description: 'a man behind a mask, muffled and fast, sweating' },
  kessler: { id: 'kessler-v1', blend: { am_echo: 0.7, am_adam: 0.3 }, speed: 1.0, pitch: -0.6, description: 'a flat hard voice, clipped orders' },
  boyd: { id: 'boyd-v1', blend: { am_onyx: 0.5, am_echo: 0.5 }, speed: 0.96, pitch: -1.4, description: 'a deep blunt voice, few words' },
  price: { id: 'price-v1', blend: { am_michael: 0.7, am_adam: 0.3 }, speed: 0.98, pitch: -0.2, description: 'a polished warm baritone, a politician, trailing off before the threat' },
  park: { id: 'park-v1', blend: { af_river: 0.6, af_nicole: 0.4 }, speed: 1.0, pitch: -0.9, description: 'a woman in her forties, a precise dry alto, level, never hurried' },
  ruiz: { id: 'ruiz-v1', blend: { am_liam: 0.6, am_echo: 0.4 }, speed: 0.98, pitch: 0.3, description: 'a young man, a quiet polite tenor, "sir" as a reflex' },
  priya: { id: 'priya-v1', blend: { af_nova: 0.6, af_jessica: 0.4 }, speed: 1.08, pitch: 0.2, description: 'a brisk confident woman, quick' },
  marcus: { id: 'marcus-v1', blend: { am_michael: 0.4, am_santa: 0.6 }, speed: 1.0, pitch: -0.5, description: 'an easy amused baritone, a dad' },
  hoang: { id: 'hoang-v1', blend: { am_adam: 0.6, am_eric: 0.4 }, speed: 0.94, pitch: 0.3, description: 'an older man, warm and careful' },
  teo: { id: 'teo-v1', blend: { am_puck: 0.7, am_liam: 0.3 }, speed: 1.1, pitch: 0.8, description: 'a young man, nineteen, says nothing' },
  auntie: { id: 'auntie-v1', blend: { af_river: 0.5, af_alloy: 0.5 }, speed: 0.9, pitch: -1.6, description: 'a woman of sixty, a flat low voice, final' },
  sal: { id: 'sal-v1', blend: { am_fenrir: 0.6, am_onyx: 0.4 }, speed: 0.86, pitch: -1.8, description: 'a big slow bass, one word at a time' },
  junie: { id: 'junie-v1', blend: { am_puck: 0.5, am_liam: 0.5 }, speed: 1.16, pitch: 0.9, description: 'a delighted young man of nineteen, fast' },
  rosa: { id: 'rosa-v1', blend: { af_sarah: 0.6, af_kore: 0.4 }, speed: 1.06, pitch: -0.4, description: 'a plain quick alto, a shopkeeper' },
  advocate: { id: 'advocate-v1', blend: { af_kore: 0.6, af_aoede: 0.4 }, speed: 1.0, pitch: -0.2, description: 'a clear firm mezzo, a public speaker' },
  ocampo: { id: 'ocampo-v1', blend: { am_adam: 0.5, am_santa: 0.5 }, speed: 0.92, pitch: 0.1, description: 'an older night clerk, wry and gentle' },
  chair: { id: 'chair-v1', blend: { af_alloy: 0.6, af_nicole: 0.4 }, speed: 0.98, pitch: -0.7, description: 'a committee chair, patient and official' },
  anchor: { id: 'anchor-v1', blend: { af_bella: 0.6, af_sky: 0.4 }, speed: 1.04, pitch: 0.0, description: 'a television news anchor, bright and even' },
  // (Jensen Return's own voice block, renamed nothing: his clips there were rendered from it)
  jensen: { id: 'jensen-v1', blend: { am_adam: 0.6, am_eric: 0.4 }, speed: 1.06, pitch: -0.3, description: "an older man, a warm bright baritone, quick and delighted, a showman's lift at the ends of sentences; standard American delivery" },
  // (Goonstown Phase C: the new voices, rendered by HotelWeek's own pipeline (Qwen3-TTS, invented, no real person); these
  // blocks are the fallback the platform's TTS reads. Mandi's is Mandi's Revenge's)
  mandi: { id: 'mandi-v1', blend: { af_heart: 0.6, af_nova: 0.4 }, speed: 1.0, pitch: 0.0, description: 'a woman in her late twenties, a warm low mezzo, blunt, dead calm when she means it; standard American delivery' },
  // (C3 placeholders until the owner's ElevenLabs casting; no clip is rendered from these)
  w1: { id: 'w1-stub', blend: { af_river: 0.7, af_nova: 0.3 }, speed: 0.96, pitch: -0.8, description: 'placeholder: a low level alto, flat calm' },
  w2: { id: 'w2-stub', blend: { af_nova: 0.6, af_heart: 0.4 }, speed: 1.08, pitch: 0.0, description: 'placeholder: a quick bright alto with a grin' },
  w3: { id: 'w3-stub', blend: { af_kore: 0.6, af_alloy: 0.4 }, speed: 0.98, pitch: -0.4, description: 'placeholder: a precise cool mezzo' },
  duke: { id: 'duke-v1', blend: { am_onyx: 0.5, am_santa: 0.5 }, speed: 1.02, pitch: -1.0, description: 'a huge friendly bass, laughing mid-line, the happiest man in any fight' },
  lucy: { id: 'lucy-v1', blend: { af_river: 0.5, af_nicole: 0.5 }, speed: 1.08, pitch: -0.5, description: 'a woman in her mid-thirties, a crisp quick polished alto; standard American delivery, no accent played for colour' },
  che: { id: 'che-v1', blend: { am_onyx: 0.7, am_santa: 0.3 }, speed: 0.86, pitch: -1.6, description: 'a man of sixty, the lowest voice in the room, soft and slow, paternal' },
  sedan: { id: 'sedan-v1', blend: { af_sky: 0.5, af_alloy: 0.5 }, speed: 1.0, pitch: 0.6, description: "a car's own pleasant chime voice, distinct from the robotaxi's" },
  driftline: { id: 'driftline-v1', blend: { af_sky: 0.7, af_nova: 0.3 }, speed: 0.96, pitch: 0.4, description: 'a calm synthetic car voice, polite and unhurried' },
};
// for each seen person: their sheet's voice id is their voice block's
for (const s of SHEETS) if (VOICES[s.id]) s.voice.id = VOICES[s.id].id;

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync(HERE, { recursive: true });
  for (const s of SHEETS) writeFileSync(`${HERE}/${s.id}.json`, JSON.stringify(s, null, 1) + '\n');
  console.log(`wrote ${SHEETS.length} sheets to ${HERE}`);
}
