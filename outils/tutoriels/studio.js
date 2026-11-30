// Studio d'enregistrement des tutoriels vidéo Aqoon UNEFD.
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
    background:linear-gradient(135deg,#0A3D7A 0%,#0071E3 55%,#12AD2B 130%);color:#fff;text-align:center;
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

const LOGO = `<svg class="logo" viewBox="0 0 64 64"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6AB2E7"/><stop offset="1" stop-color="#0071E3"/></linearGradient></defs><rect width="64" height="64" rx="14" fill="url(#lg)"/><path d="M0 44 Q32 34 64 44 V64 H0Z" fill="#12AD2B"/><path d="M32 13 L46 41 H38.5 L32 27.5 L25.5 41 H18 Z" fill="#fff"/><path d="M32 6.5 l1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5z" fill="#D7141A"/></svg>`;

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
