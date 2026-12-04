S=$(dirname $0); O=/Users/sheed/Desktop/GameMog/HotelWeek/shots/goonstown/c34/keyart
H=/Users/sheed/Desktop/GameMog/HotelWeek/speedrun/chrome-slot.sh; SL=$(zsh $H take c34-ka)
cd /Users/sheed/Desktop/GameMog/MogCity-c3
EV="(() => { const C = WAGMI.storyCast; const r = []; for (const n of C.live) { const f = C.get(n); if (!f) continue; for (const k of ['fur-lift', 'hero-glam', 'face-lift']) if (n === 'Mandi' && f.wardrobe?.[k]) { f.wardrobe[k].visible = false; r.push(k); } } const L = []; WAGMI.hwSetScene?.()?.traverse?.((o) => { if (o.isLight && o.intensity > 0) L.push((o.type || '') + ':' + (o.name || '') + ':' + o.intensity.toFixed(2) + ':' + (o.color?.getHexString?.() || '')); }); return r.join(',') + ' frozen ' + C.live.length + ' L ' + L.slice(0, 30).join(' | '); })()"
EVAL="$EV" CPORT=9665 DPR=${DPR:-1} TILES=${TILES:-1} JITTER=${JITTER:-0} KAWAIT=30000 timeout 900 node $S/kashot34.mjs $O/ka34-${TAG:-h}.png goon-ka34/world.json M11 keys 1280 720 '&cinegrade=keyart34' > $S/ka-${TAG:-h}.log 2>&1; pkill -f "remote-debugging-port=9665"
zsh $H give $SL; echo done > $S/ka-${TAG:-h}.done
