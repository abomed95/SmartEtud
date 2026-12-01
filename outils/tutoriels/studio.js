// Studio d'enregistrement des tutoriels vidéo CASAF.
// Superpose à l'application réelle : curseur animé, sous-titres, étapes et cartes de titre.
const { chromium } = require('playwright');

const W = 1280, H = 720;

// Injecté dans chaque page : calques visuels (le curseur système n'apparaît pas dans l'enregistrement)
const OVERLAY = () => {
  const css = `
  #tuto-cursor{position:fixed;left:0;top:0;width:26px;height:26px;z-index:2147483647;pointer-events:none;
    transform:translate(640px,360px);transition:transform .55s cubic-bezier(.25,.1,.25,1)}
  #tuto-cursor svg{filter:drop-shadow(0 2px 3px rgba(0,0,0,.45))}
  .tuto-ripple{position:fixed;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;pointer-events:none;
    z-index:2147483646;border:3px solid #0071E3;animation:tr .55s ease-out forwards}
  @keyframes tr{from{transform:scale(.3);opacity:1}to{transform:scale(1.6);opacity:0}}
  #tuto-caption{position:fixed;left:50%;bottom:34px;transform:translateX(-50%);max-width:980px;z-index:2147483645;
    background:rgba(20,20,22,.88);color:#fff;font:600 21px/1.4 -apple-system,"SF Pro Text",Inter,"DejaVu Sans",sans-serif;
    padding:12px 22px;border-radius:16px;text-align:center;pointer-events:none;backdrop-filter:blur(12px);
    box-shadow:0 8px 30px rgba(0,0,0,.3);transition:opacity .3s}
  #tuto-caption:empty{opacity:0}
  #tuto-step{position:fixed;right:18px;top:64px;z-index:2147483645;pointer-events:none;
    background:#0071E3;color:#fff;font:700 14px/1 -apple-system,Inter,"DejaVu Sans",sans-serif;padding:9px 14px;border-radius:999px;
    box-shadow:0 6px 20px rgba(0,113,227,.35);transition:opacity .3s}
  #tuto-step:empty{opacity:0}
  #tuto-card{position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;justify-content:center;
    background:linear-gradient(135deg,#3B1A5C 0%,#5B2A86 50%,#1E73BE 115%);color:#fff;text-align:center;
    font-family:-apple-system,"SF Pro Display",Inter,"DejaVu Sans",sans-serif;transition:opacity .6s}
  #tuto-card h1{font-size:54px;font-weight:800;margin:18px 0 6px;letter-spacing:-.02em}
  #tuto-card h2{font-size:26px;font-weight:500;opacity:.9;margin:0}
  #tuto-card ul{list-style:none;padding:0;margin:26px 0 0;font-size:21px;line-height:1.75;opacity:.95}
  #tuto-card .logo{width:96px;height:96px;border-radius:22%;box-shadow:0 12px 40px rgba(0,0,0,.3)}`;
  const init = () => {
    if (document.getElementById('tuto-cursor')) return;
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    const c = document.createElement('div'); c.id = 'tuto-cursor';
    c.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 2l16 9.5-7 1.6-3.6 6.9z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    const cap = document.createElement('div'); cap.id = 'tuto-caption';
    const step = document.createElement('div'); step.id = 'tuto-step';
    document.body.append(c, cap, step);
    window.__tuto = {
      move: (x, y) => { c.style.transform = `translate(${x - 4}px,${y - 2}px)`; },
      ripple: (x, y) => { const r = document.createElement('div'); r.className = 'tuto-ripple'; r.style.left = x + 'px'; r.style.top = y + 'px'; document.body.appendChild(r); setTimeout(() => r.remove(), 700); },
      caption: (t) => { cap.textContent = t || ''; },
      step: (t) => { step.textContent = t || ''; },
      card: (html) => {
        let k = document.getElementById('tuto-card');
        if (!html) { if (k) { k.style.opacity = 0; setTimeout(() => k.remove(), 650); } return; }
        if (!k) { k = document.createElement('div'); k.id = 'tuto-card'; document.body.appendChild(k); }
        k.innerHTML = html; k.style.opacity = 1;
      },
    };
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
};

const LOGO = `<svg class="logo" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="CASAF"><defs>
 <linearGradient id="gv" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2E9E44"/><stop offset="1" stop-color="#7CC242"/></linearGradient>
 <linearGradient id="gb" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1E73BE"/><stop offset="1" stop-color="#5BB4E5"/></linearGradient>
 <linearGradient id="gp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7B3FB0"/><stop offset="1" stop-color="#5B2A86"/></linearGradient>
</defs>
 <rect width="64" height="64" rx="14" fill="#fff"/>
 <path d="M7.24,30.63 L7.31,29.38 L7.54,28.13 L7.92,26.87 L8.44,25.62 L9.10,24.39 L9.90,23.18 L10.84,22.01 L11.90,20.88 L13.09,19.80 L14.40,18.79 L15.82,17.84 L17.34,16.97 L18.95,16.19 L20.65,15.49 L22.43,14.90 L24.27,14.40 L26.15,14.01 L28.08,13.73 L30.03,13.56 L32.00,13.50 L33.97,13.56 L35.92,13.73 L37.85,14.01 L39.73,14.40 L41.57,14.90 L43.35,15.49 L45.05,16.19 L46.66,16.97 L48.18,17.84 L49.60,18.79 L50.91,19.80 L52.10,20.88 L53.16,22.01 L54.10,23.18 L54.90,24.39 L55.56,25.62 L56.08,26.87 L56.46,28.13 L56.69,29.38 L56.76,30.63 L56.76,30.63 L56.20,29.49 L55.56,28.39 L54.81,27.34 L53.98,26.34 L53.04,25.39 L52.03,24.50 L50.93,23.67 L49.75,22.90 L48.51,22.20 L47.20,21.55 L45.84,20.97 L44.42,20.45 L42.97,19.99 L41.47,19.59 L39.94,19.26 L38.38,18.98 L36.81,18.77 L35.21,18.62 L33.61,18.53 L32.00,18.50 L30.39,18.53 L28.79,18.62 L27.19,18.77 L25.62,18.98 L24.06,19.26 L22.53,19.59 L21.03,19.99 L19.58,20.45 L18.16,20.97 L16.80,21.55 L15.49,22.20 L14.25,22.90 L13.07,23.67 L11.97,24.50 L10.96,25.39 L10.02,26.34 L9.19,27.34 L8.44,28.39 L7.80,29.49 L7.24,30.63 Z" fill="url(#gv)"/>
 <path d="M22.28,48.50 L21.29,48.37 L20.31,48.18 L19.35,47.95 L18.41,47.68 L17.49,47.36 L16.58,47.01 L15.71,46.62 L14.86,46.19 L14.04,45.73 L13.26,45.23 L12.51,44.69 L11.81,44.13 L11.14,43.53 L10.52,42.90 L9.95,42.25 L9.42,41.57 L8.95,40.87 L8.53,40.15 L8.16,39.41 L7.85,38.66 L7.60,37.89 L7.40,37.12 L7.26,36.34 L7.18,35.56 L7.16,34.78 L7.20,34.00 L7.29,33.23 L7.44,32.46 L7.65,31.71 L7.91,30.97 L8.22,30.24 L8.59,29.54 L9.00,28.85 L9.46,28.19 L9.97,27.55 L10.52,26.94 L11.12,26.36 L11.76,25.81 L12.43,25.29 L13.16,24.82 L13.16,24.82 L12.77,25.51 L12.41,26.19 L12.08,26.86 L11.78,27.53 L11.53,28.20 L11.31,28.86 L11.13,29.52 L10.98,30.18 L10.87,30.83 L10.79,31.48 L10.75,32.12 L10.73,32.75 L10.75,33.38 L10.80,34.00 L10.88,34.62 L10.99,35.23 L11.13,35.83 L11.30,36.43 L11.49,37.03 L11.72,37.62 L11.97,38.21 L12.25,38.80 L12.55,39.38 L12.89,39.95 L13.25,40.53 L13.64,41.10 L14.06,41.67 L14.51,42.23 L14.99,42.79 L15.50,43.34 L16.04,43.89 L16.61,44.44 L17.21,44.97 L17.85,45.50 L18.51,46.03 L19.21,46.54 L19.93,47.04 L20.69,47.53 L21.47,48.01 L22.28,48.50 Z" fill="url(#gb)"/>
 <g transform="translate(17.66,47)"><path d="M13.0859375 0.390625Q7.51953125 0.390625 4.443359375 -2.490234375Q1.3671875 -5.37109375 1.3671875 -10.37109375Q1.3671875 -15.17578125 3.3984375 -18.837890625Q5.4296875 -22.5 9.19921875 -24.4921875Q12.96875 -26.484375 17.8125 -26.484375Q22.2265625 -26.484375 27.05078125 -25.46875L26.015625 -18.88671875H24.375V-22.67578125Q23.3203125 -23.515625 21.826171875 -23.974609375Q20.33203125 -24.43359375 18.69140625 -24.43359375Q15.46875 -24.43359375 12.900390625 -22.63671875Q10.33203125 -20.83984375 8.90625 -17.568359375Q7.48046875 -14.296875 7.48046875 -10.1953125Q7.48046875 -6.15234375 9.27734375 -3.88671875Q11.07421875 -1.62109375 14.3359375 -1.62109375Q16.25 -1.62109375 18.18359375 -2.177734375Q20.1171875 -2.734375 21.30859375 -3.59375L22.8125 -7.890625H24.47265625L23.18359375 -1.25Q20.9765625 -0.52734375 18.30078125 -0.068359375Q15.625 0.390625 13.0859375 0.390625Z" fill="url(#gp)"/></g>
 <path d="M9.99,6.82 L12.84,10.40 L17.26,9.18 L14.73,13.00 L17.26,16.82 L12.84,15.60 L9.99,19.18 L9.79,14.60 L5.50,13.00 L9.79,11.40 Z" fill="#E0252B"/>
</svg>`;

class Studio {
  constructor(page) { this.page = page; this.x = W / 2; this.y = H / 2; }
  static async open(outDir) {
    const browser = await chromium.launch();
    const context = await browser.newContext({
      viewport: { width: W, height: H }, deviceScaleFactor: 1, locale: 'fr-FR', colorScheme: 'light',
      recordVideo: { dir: outDir, size: { width: W, height: H } }, acceptDownloads: true,
    });
    await context.addInitScript(OVERLAY);
    const page = await context.newPage();
    const s = new Studio(page); s.browser = browser; s.context = context;
    return s;
  }
  wait(ms) { return this.page.waitForTimeout(ms); }
  async ready() { await this.page.waitForFunction(() => !!window.__tuto); }
  async say(text, ms = 2600) { await this.ready(); await this.page.evaluate((t) => window.__tuto.caption(t), text); if (ms) await this.wait(ms); }
  async step(text) { await this.ready(); await this.page.evaluate((t) => window.__tuto.step(t), text); }
  async card(titre, sousTitre, points = []) {
    await this.ready();
    const html = `${LOGO}<h1>${titre}</h1><h2>${sousTitre}</h2>${points.length ? `<ul>${points.map((p) => `<li>${p}</li>`).join('')}</ul>` : ''}`;
    await this.page.evaluate((h) => window.__tuto.card(h), html);
  }
  async hideCard() { await this.page.evaluate(() => window.__tuto.card(null)); await this.wait(700); }

  /** Déplace le curseur visible (et la souris réelle, pour les effets de survol). */
  async moveTo(locator) {
    await locator.scrollIntoViewIfNeeded();
    const b = await locator.boundingBox();
    if (!b) throw new Error('Élément invisible');
    const x = b.x + Math.min(b.width / 2, 60), y = b.y + b.height / 2;
    await this.page.evaluate(([a, c]) => window.__tuto.move(a, c), [x, y]);
    await this.page.mouse.move(x, y, { steps: 12 });
    this.x = x; this.y = y;
    await this.wait(600);
  }
  async click(locator, pause = 700) {
    await this.moveTo(locator);
    await this.page.evaluate(([a, c]) => window.__tuto.ripple(a, c), [this.x, this.y]);
    await locator.click();
    await this.wait(pause);
  }
  async type(locator, text, pause = 350) {
    await this.click(locator, 200);
    await locator.fill('');
    await locator.pressSequentially(String(text), { delay: 55 });
    await this.wait(pause);
  }
  async select(locator, label, pause = 600) {
    await this.click(locator, 250);
    await locator.selectOption({ label });
    await this.wait(pause);
  }
  async login(email, password) {
    await this.page.goto(`${process.env.BASE_URL}/login`);
    await this.ready();
    await this.type(this.page.locator('#email'), email);
    await this.type(this.page.locator('#password'), password);
    await this.click(this.page.getByRole('button', { name: /Se connecter/ }), 300);
    await this.page.waitForURL('**/dashboard');
    await this.wait(1500);
  }
  /** Clic sur un lien du menu latéral. */
  async menu(label) {
    await this.say('', 0);
    await this.click(this.page.locator('aside nav a', { hasText: label }), 1400);
  }
  dialog() { return this.page.getByRole('dialog').last(); }
  async close() {
    const video = this.page.video();
    await this.context.close(); await this.browser.close();
    return video.path();
  }
}

module.exports = { Studio };
