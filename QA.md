# Verification — 2026-09-28

- Production build succeeds with Three.js 0.186.1 and Vite 8.3.1.
- Three Node tests pass: complete fishing/economy/save loop, missed bites and snapped line, corrupt save recovery.
- Real Chromium on Windows completed cast, bite, hook, assisted fight, landing, creel sale, location travel, and reload persistence.
- Desktop screenshot reviewed at 1440 × 900; touch layout reviewed at 390 × 844. Settings and assisted reeling were exercised with touch input.
- No page or renderer errors recorded during the passing browser run.
- A slow-rendering test exposed frame-rate-dependent gameplay; simulation now advances through bounded substeps independently of render rate.

Physical iPhone Safari, device motion permission and long-duration thermal performance were not exercised. Motion aiming remains opt-in, with touch aiming available. No online leaderboard or multiplayer backend is included.

![Desktop](docs/desktop.jpg)

## Loading / audio / vertical pass

- Phone-sized Chromium cold start reached the lightweight scene in 550 ms on the connected PC (not a physical-iPhone timing claim).
- Verified visible loading state, lightweight and high-quality startup, unavailable WebGL, failed world-module download, and no secondary null-element exception in error recovery.
- Verified fishing effects through an AudioContext analyser: running context, nonzero waveform, peak below full scale; tested each mixer slider and master mute.
- Repeated the complete mobile cast → bite → hook → catch → sell → line-upgrade → reload loop, followed by travel and storm rendering/audio. No page errors were recorded.
- Mobile rod/bobber visibility improved; cast/hook/land guide, bite pulse, tension warning treatment and sound controls added. Reduced-motion settings disable the bite animation.
