// The detail view a lipstick card opens in place on a static page (like MatchDetail in the app): photo,
// names, a strip comparing it with a color, how close it is, finish, type and price, Save to My Favorites
// and a link to its dupes. Used by the dupe pages (build-dupe-pages.js) and the shade pages (build-shade-pages.js).
// Cards opt in with data-match="<key>"; data is the JSON of what each key shows:
// { brand, shade, product, img, alt, hex, ink, tier, facts: [[label, value]], dupes, save, ref? }
// where ref is [name, hex, ink] of the color it's compared with, when that differs from card to card.
const { esc, inkOn } = require('./page-utils');

const DETAIL_CSS = `/* A match card opened up (like MatchDetail in the app): centered on desktop, a bottom sheet on phones */
html{scrollbar-gutter:stable}
body:has(.detail[open]){overflow:hidden}
.detail{width:min(520px,92vw);max-width:none;max-height:88vh;padding:0;border:0;border-radius:18px;background:#fff;color:#2A1A14;box-shadow:0 24px 60px rgba(42,26,20,.32);overflow-y:auto;overscroll-behavior:contain}
.detail[open]{animation:detailIn .2s ease}
.detail::backdrop{background:rgba(42,26,20,.48)}
@keyframes detailIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
@keyframes detailUp{from{transform:translateY(100%)}to{transform:none}}
.detail-top{position:relative;display:flex;align-items:center;justify-content:center;height:44px}
.detail-handle{display:none;width:40px;height:4px;border-radius:2px;background:#E0D0C4}
.detail-close{position:absolute;right:6px;top:0;width:44px;height:44px;border:0;padding:0;background:none;color:#5C3D30;font:20px/1 'Hanken Grotesk',sans-serif;cursor:pointer}
.detail-body{display:flex;flex-direction:column;gap:16px;padding:2px 18px 22px}
.detail-head{display:flex;gap:14px;align-items:stretch}
.detail-photo{flex:none;width:160px;height:170px;border-radius:12px;background:#F0E8DF;display:flex;align-items:center;justify-content:center;overflow:hidden}
.detail-photo img{width:calc(100% - 16px);height:calc(100% - 16px);object-fit:contain;mix-blend-mode:multiply}
.detail-names{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:center;gap:6px;overflow-wrap:anywhere}
.detail-brand{font-size:12px;font-weight:500;letter-spacing:.1em;text-transform:uppercase;color:#5C3D30}
.detail-shade{font-family:'Gloock',serif;font-weight:400;font-size:25px;line-height:1.08}
.detail-product{font-size:15px;line-height:1.35;color:#3D2820}
.detail-strip{display:flex;gap:3px;height:64px;border-radius:12px;overflow:hidden;background:#fff}
.detail-strip span{flex:1;min-width:0;display:flex;align-items:flex-end;padding:8px 10px;font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.detail-this{justify-content:flex-end}
.detail-match{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-top:8px}
.detail-tier{font-size:17px;font-weight:600;color:#B54A6A}
.detail-hex{font-family:ui-monospace,Menlo,monospace;font-size:13px;color:#5C3D30}
.detail-facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(96px,1fr));gap:8px;margin:0}
.detail-facts div{background:#FAF6F1;border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:3px}
.detail-facts dt{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#5C3D30}
.detail-facts dd{margin:0;font-size:15px;font-weight:500}
.detail-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.detail-actions>*{height:48px;border-radius:24px;display:flex;align-items:center;justify-content:center;gap:8px;font:500 15px 'Hanken Grotesk',sans-serif;cursor:pointer}
.detail-save{background:#2A1A14;color:#FAF6F1;border:1px solid #2A1A14}
.detail-save.on{background:#B54A6A;border-color:#B54A6A}
.detail-dupes{background:#fff;color:#2A1A14;border:1px solid #2A1A14}
.detail-dupes:hover{color:#2A1A14;background:#FAF6F1}
@media (max-width:900px){
  .detail{width:100%;max-width:100%;margin:auto 0 0;border-radius:22px 22px 0 0;box-shadow:0 -10px 30px rgba(42,26,20,.22);padding-bottom:env(safe-area-inset-bottom)}
  .detail[open]{animation:detailUp .25s ease-out}
  .detail-handle{display:block}
  .detail-photo{width:124px;height:132px}
  .detail-save .long{display:none}
}
@media (prefers-reduced-motion:reduce){.detail[open]{animation:none}}`;

// ref: the color every card is compared with ({ name, hex }), or null when each card brings its own
const detailDialog = ({ ref, data, uiSource, dupesLabel = 'Find its dupes' }) => `<dialog class="detail">
  <div class="detail-top"><span class="detail-handle" aria-hidden="true"></span><button type="button" class="detail-close" aria-label="Close details">✕</button></div>
  <div class="detail-body">
    <div class="detail-head">
      <div class="detail-photo"><img alt="" width="240" height="240"></div>
      <div class="detail-names" translate="no"><span class="detail-brand"></span><span class="detail-shade"></span><span class="detail-product"></span></div>
    </div>
    <div>
      <div class="detail-strip"><span class="detail-src" translate="no"${ref ? ` style="background:${ref.hex};color:${inkOn(ref.hex)}"` : ''}>${ref ? esc(ref.name) : ''}</span><span class="detail-this">This lipstick</span></div>
      <div class="detail-match"><span class="detail-tier"></span><span class="detail-hex" translate="no"></span></div>
    </div>
    <dl class="detail-facts"></dl>
    <div class="detail-actions">
      <button type="button" class="detail-save" aria-pressed="false"><span class="heart" aria-hidden="true">♡</span><span class="label-off">Save<span class="long"> to My Favorites</span></span><span class="label-on" hidden>Saved</span></button>
      <a class="detail-dupes" href="/dupe-finder/">${esc(dupesLabel)}</a>
    </div>
  </div>
</dialog>
<script type="application/json" id="match-data">${data}</script>
<script>
(() => {
  const dialog = document.querySelector('.detail');
  if (!dialog.showModal) return; // no dialog support: the cards stay links to the finder
  const data = JSON.parse(document.getElementById('match-data').textContent);
  const $ = sel => dialog.querySelector(sel);
  const KEY = 'lipstick-wishlist';
  const saved = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } };
  const same = (a, b) => a.brand === b.brand && a.shade === b.shade;
  let m;
  function showSaved() {
    const on = saved().some(x => same(x, m.save)), b = $('.detail-save');
    b.setAttribute('aria-pressed', on); b.classList.toggle('on', on);
    $('.heart').textContent = on ? '♥' : '♡';
    $('.label-off').hidden = on; $('.label-on').hidden = !on;
  }
  document.querySelectorAll('.card[data-match]').forEach(card => card.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return; // opening in a new tab still goes to the finder
    e.preventDefault();
    m = data[card.dataset.match];
    dialog.setAttribute('aria-label', m.brand + ' ' + m.shade + ' details');
    const img = $('.detail-photo img');
    img.src = m.img; img.alt = m.alt; img.hidden = !m.img;
    $('.detail-brand').textContent = m.brand;
    $('.detail-shade').textContent = m.shade;
    $('.detail-product').textContent = m.product;
    const swatch = $('.detail-this');
    swatch.style.background = m.hex; swatch.style.color = m.ink;
    $('.detail-tier').textContent = m.tier;
    $('.detail-hex').textContent = m.hex.toUpperCase();
    $('.detail-facts').replaceChildren(...m.facts.map(([label, value]) => {
      const box = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = label; dd.textContent = value; box.append(dt, dd); return box;
    }));
    $('.detail-dupes').href = m.dupes;
    if (m.ref) { // the color this lipstick is compared with, when it differs from card to card
      const src = $('.detail-src');
      src.textContent = m.ref[0]; src.style.background = m.ref[1]; src.style.color = m.ref[2];
    }
    showSaved();
    dialog.showModal();
    window.gtag?.('event', 'view_match_detail', { brand: m.save.brand, shade: m.save.shade, ui_source: '${uiSource}' });
  }));
  $('.detail-close').addEventListener('click', () => dialog.close());
  // A click on the backdrop lands on the dialog itself
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  $('.detail-save').addEventListener('click', () => {
    const list = saved(), has = list.some(x => same(x, m.save));
    try { localStorage.setItem(KEY, JSON.stringify(has ? list.filter(x => !same(x, m.save)) : [...list, m.save])); } catch (e) {}
    window.gtag?.('event', has ? 'remove_from_wishlist' : 'add_to_wishlist', { brand: m.save.brand, shade: m.save.shade });
    showSaved();
  });
})();
</script>`;

// The JSON for detailDialog's data, safe inside a script tag
const detailJson = obj => JSON.stringify(obj).replace(/</g, '\\u003c');

module.exports = { DETAIL_CSS, detailDialog, detailJson };
