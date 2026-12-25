# Soprano Recorder Chart (`recorder-board`)

**Live site:** <https://peterkuo.github.io/recorder-board/>
**Catalog:** <https://peterkuo.github.io/webApps/>

An interactive wooden 8-hole soprano (descant) recorder fingering chart built for elementary music lessons, parents, and teachers.

- **Baroque (English · B) / German (G) switch** prominently placed at the top to prevent teaching the wrong fingering for **F and F♯**.
- **Full C5–D7 range** (written C4–D6, including common exam notes **F, ♯F, ♭B**, and high notes).
- **Direct 8-hole wooden diagram** supporting **open / closed / half-hole** toggling on the back thumb hole (**0**) and lower double holes (**6, 7**).
- **Treble staff & solfège** synced with soft local **WebAudio** recorder synthesis (no audio files, no external CDNs).
- **Fingering Quiz mode** with three ranges (Basic C5–D6, Exam notes, Full C5–D7), hole-by-hole hints, audio prompt, and local streak tracking.
- **18 languages** with automatic browser-language detection, RTL layout for Arabic, and a single-file downloadable offline HTML copy.

## How to Use

1. Check the letter stamped near the thumb hole on the back of your recorder: **B** = **Baroque (English)**, **G** = **German**.
2. In **Explore** mode, tap any note button (**C5–D7**) to view its fingering, treble staff notation, solfège, and hear a soft tone.
3. Tap any hole directly on the wooden recorder to look up its note. Holes **0, 6, and 7** cycle **open → closed → half**.
4. Use **♯ / ♭** to switch enharmonic spellings (e.g., A♯ ↔ B♭).
5. Switch to **Quiz** mode to practice covering holes from memory, with **Hint**, **Hear note**, and **Check** feedback.
6. Keyboard shortcuts: **← / →** step through notes, **Space** plays the tone, **?** opens Help, **Esc** closes dialogs, and **Ctrl+S / ⌘S** downloads the offline HTML file.

## Platforms & Add to Home Screen

- **iPhone / iPad (Safari):** Tap **Share** → **Add to Home Screen** → **Add**.
- **Android (Chrome):** Open **⋮** → **Install** or **Add to Home screen**, then follow the prompts.
- **Desktop (Chrome / Edge / Safari / Firefox):** Works directly in the browser and offline after first load.

## Offline Scope & Updates

- Zero external runtime dependencies or CDNs. All tones are synthesized via WebAudio.
- Opening from a browser or the public catalog checks for updates automatically.
- Opening from your own Home Screen icon only updates when you tap **Check for updates and install** inside Help (`?`).
- The downloaded `recorder-board.html` single file never updates automatically, even when online.

## Privacy & Analytics

- Fingering preferences, language choice, and quiz best streak stay exclusively in your browser's `localStorage`.
- On the official GitHub Pages origin (`https://peterkuo.github.io/recorder-board/`), online page views are counted once per visit with [GoatCounter](https://www.goatcounter.com/help/privacy) using a fixed path without URL parameters, quiz data, or user input. Local, preview, and offline copies send zero requests.
- Optional feedback opens the shared form in a new tab only when clicked; no personal data is attached.

## Development & Verification

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
node tools/smoke.mjs
```

## Notes & Limits

- Fingerings follow standard **Yamaha YRS-24B (Baroque)** and **YRS-23 (German)** charts. Altissimo notes (`C♯7`, `D7`) may vary slightly by recorder model and breath pressure.
- Mobile browsers require silent mode to be turned off to hear WebAudio playback.

## License

MIT License — © 2026 TaiOne.
I write under the pen name **TaiOne**, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.
