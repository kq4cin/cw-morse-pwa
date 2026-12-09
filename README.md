# 📡 Operation Silent Watch: BASE-01

An offline-capable **Progressive Web App** for learning Morse code (CW) on a phone, set at a tactical base camp.
Start from zero and work through the full alphabet, numbers, prosigns and Q-codes, then live field missions,
taking orders from the voices of the BASE-01 radio net.

**▶ Live app:** https://kq4cin.github.io/cw-morse-pwa/ (open on your phone, then *Add to Home Screen*)

## ✨ Features

- **Two keyer modes**: a single straight key, or two iambic paddles with Mode A/B, element memory and multi-touch squeeze
- **Left- or right-handed**: swap the dit and dah paddles
- **Click-free sidetone**: Web Audio tone with adjustable pitch (600–700 Hz)
- **10-module Koch curriculum**: A–Z, 0–9, prosigns, Q-codes, a Night Watch storm-static simulation, and a Vigenère cipher module
- **Copy & Send drills** scored character by character, with an exam mode
- **Character voices**: Sgt. Miller, Elena, Doc Vance and Jackson, spoken by Kokoro TTS in a Web Worker, falling back to the browser's built-in voice
- **Night-vision red theme** for low-light use
- **Works offline** and can be installed to the home screen; progress is saved in `localStorage`

## 🚀 Getting Started

```bash
npm install
npm run dev        # http://<your-LAN-IP>:5173 on your phone
npm test           # logic tests
npm run build      # production PWA build → dist/
npm run preview    # serve the build on :4173
```

> Installing as a PWA requires HTTPS (or `localhost`).

## ⌨️ Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `Space` | Straight key |
| `Z` / `←` | Left paddle |
| `X` / `→` | Right paddle |
| `Enter` | Transmit |
| `Backspace` / `Esc` | Delete / Clear |

## 🛠️ Built With

React · TypeScript · Vite · vite-plugin-pwa · Web Audio API · kokoro-js

---

73 de KQ4CIN
