# C3.4 key-art tooling (superseded by the engine photo mode)
- `make-world.py` + `keys-step.json`: the key-art world (M11 'keys' garage set).
- `kashot34.mjs`: one still of a step (`DPR`, `TILES` (view-offset tiles), `JITTER` (sub-pixel accumulation), `EVAL` js before the shot).
- `ka-run.sh`: the run used for MASTER-c34-2560 (DPR=2, TILES=1, JITTER=0, grade `keyart34`, Mandi's lifts off, lights only).
- `poster34.mjs`: cover / wide / icon from a master (`TITLETOP=1 BIG=128 YB=596 TAGY=690 SC=2 IS=2 ICX=0.42`).
- `studio.mjs`: one cast member (or the hero) on the cast gate's pavement, shot full / face / 3-4 / neck / collar.
Why supersampling failed (C3.4): DPR >= 3 stalls Chrome's Page.captureScreenshot in this scene; 4x4 view-offset tiles join with
exposure steps between tiles (the frame's exposure/bloom adapt per tile); jittered accumulation ghosts the goons (the set's idle
keeps moving); freezing time (performance.now/rAF) broke the frame (washed passes, the goons' wardrobe not applied) and making
AnimationMixer.update a no-op left the goons missing and Mandi's coat unskinned.
