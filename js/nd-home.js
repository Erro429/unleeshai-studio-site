/* UNLEESH — Nudot-exact home: mounts every section module that exists. */
const SECTIONS = ['hero', 'tunnel', 'stm', 'ring', 'live', 'archive', 'guide', 'footer'];

const HEADER_REVEAL_Y = 300; // reference: #nav swaps to #nav_scroll past 300px

export async function init() {
  document.body.classList.add('nd-top');
  const headerSt = ScrollTrigger.create({
    start: 0, end: 'max',
    onUpdate: (self) => document.body.classList.toggle('nd-top', self.scroll() <= HEADER_REVEAL_Y),
  });
  // body outlives page transitions: drop the home-only header state when leaving
  document.addEventListener('transition:leave', () => {
    headerSt.kill();
    document.body.classList.remove('nd-top');
  }, { once: true });
  const present = SECTIONS
    .map((s) => ({ s, root: document.querySelector(`[data-nd="${s}"]`) }))
    .filter((x) => x.root);
  // fetch every module at once, then mount in document order so pins measure top-down
  const mods = await Promise.all(present.map(({ s }) => import(`./nd-${s}.js`).catch((e) => e)));
  for (let i = 0; i < present.length; i++) {
    const { s, root } = present[i];
    if (mods[i] instanceof Error) { console.error(`nd ${s} failed to load`, mods[i]); continue; }
    try { await mods[i].init(root); } catch (e) { console.error(`nd ${s} failed`, e); }
  }
  syncTunnelToStm();
  ScrollTrigger.refresh();
}

/* The tunnel's sticky stage must last exactly as long as the stm layer scrolling over it
   (reference: one 600vh track = 100vh + 500vh stm). Our stm is taller (7 dotted letters,
   not 5), so size the track from stm's real height instead of a fixed 600vh. */
function syncTunnelToStm() {
  const tunnel = document.querySelector('[data-nd="tunnel"]');
  const stm = document.querySelector('[data-nd="stm"]');
  if (!tunnel || !stm) return;
  const apply = () => {
    const h = stm.offsetHeight;
    if (!h || window.innerWidth <= 768) { tunnel.style.height = ''; tunnel.style.marginBottom = ''; return; }
    tunnel.style.height = `calc(100vh + ${h}px)`;
    tunnel.style.marginBottom = `-${h}px`;
  };
  apply();
  new ResizeObserver(() => { apply(); ScrollTrigger.refresh(); }).observe(stm);
}
