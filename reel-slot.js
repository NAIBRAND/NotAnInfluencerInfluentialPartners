/**
 * <reel-slot> — autoplaying Instagram-reel tile that links to the post.
 *
 * Drop a reel's video file (.mp4 / .webm / .mov) onto the tile: it plays
 * on its own (muted, looped, inline) and TAPPING it opens the Instagram
 * post in a new tab. The dropped clip persists across reloads via
 * IndexedDB (keyed by the slot id) so large video isn't stuffed into a
 * JSON sidecar or localStorage.
 *
 * Attributes:
 *   id           Persistence key. REQUIRED — each tile needs a distinct id.
 *   href         Instagram post/reel URL. Tapping the tile opens it.
 *   poster       Optional image URL shown before/behind the video.
 *   placeholder  Empty-state caption (default: 'Drop reel video').
 *
 * Sizing: fills its container; put it in a sized wrapper.
 */
(() => {
  const DB_NAME = 'reel-slots';
  const STORE = 'clips';
  const ACCEPT = ['video/mp4', 'video/webm', 'video/quicktime', 'video/ogg'];

  let dbP = null;
  function db() {
    if (dbP) return dbP;
    dbP = new Promise((res, rej) => {
      const r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return dbP;
  }
  async function idbGet(key) {
    const d = await db();
    return new Promise((res) => {
      const tx = d.transaction(STORE, 'readonly').objectStore(STORE).get(key);
      tx.onsuccess = () => res(tx.result || null);
      tx.onerror = () => res(null);
    });
  }
  async function idbSet(key, blob) {
    const d = await db();
    return new Promise((res, rej) => {
      const tx = d.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(blob, key);
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  }

  const igIcon =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<rect x="2" y="2" width="20" height="20" rx="5"/>' +
    '<circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1.1" fill="currentColor" stroke="none"/></svg>';

  const css =
    ':host{display:block;position:relative;width:100%;height:100%;overflow:hidden;' +
    '  cursor:pointer;background:#111;color:#F4F1EA;' +
    '  font:13px/1.35 system-ui,-apple-system,sans-serif}' +
    'video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:none;' +
    '  background:#111}' +
    ':host([data-filled]) video{display:block}' +
    '.empty{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;' +
    '  justify-content:center;gap:8px;text-align:center;padding:16px;box-sizing:border-box;' +
    '  user-select:none;background:#E4E0D6;color:#6b675e}' +
    ':host([data-filled]) .empty{display:none}' +
    '.empty svg{opacity:.5}' +
    '.empty .cap{font-weight:600;letter-spacing:.02em}' +
    '.empty .sub{font-size:11px;letter-spacing:.04em;text-transform:uppercase;' +
    '  font-family:"Space Mono",monospace}' +
    '.empty u{text-underline-offset:2px}' +
    // Instagram badge — always visible so the tile reads as "opens the post".
    '.badge{position:absolute;right:10px;top:10px;display:flex;align-items:center;gap:6px;' +
    '  padding:6px 10px;border-radius:999px;background:rgba(11,11,11,.62);color:#fff;' +
    '  font:600 11px/1 system-ui,-apple-system,sans-serif;letter-spacing:.02em;' +
    '  backdrop-filter:blur(6px);pointer-events:none;z-index:2}' +
    // Drag-over affordance.
    ':host([data-over])::after{content:"";position:absolute;inset:0;z-index:3;' +
    '  outline:3px solid #0B0B0B;outline-offset:-3px;background:rgba(11,11,11,.12)}' +
    // Small replace control (only while a clip is loaded).
    '.replace{position:absolute;left:10px;top:10px;z-index:4;display:none;appearance:none;' +
    '  border:0;border-radius:6px;padding:5px 9px;cursor:pointer;color:#fff;' +
    '  background:rgba(11,11,11,.62);backdrop-filter:blur(6px);' +
    '  font:11px/1 system-ui,-apple-system,sans-serif}' +
    ':host([data-filled]:hover) .replace{display:block}' +
    '.replace:hover{background:rgba(11,11,11,.85)}';

  class ReelSlot extends HTMLElement {
    static get observedAttributes() { return ['href', 'poster', 'placeholder']; }

    constructor() {
      super();
      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML =
        '<style>' + css + '</style>' +
        '<video muted loop playsinline autoplay preload="metadata"></video>' +
        '<div class="empty">' +
        '  <div class="cap"></div>' +
        '  <div class="sub">Drop reel video · or <u>browse</u></div></div>' +
                '<button class="replace" type="button">Replace</button>' +
        '<input type="file" accept="' + ACCEPT.join(',') + '" hidden>';
      this._video = root.querySelector('video');
      this._empty = root.querySelector('.empty');
      this._cap = root.querySelector('.cap');
      this._input = root.querySelector('input');
      this._depth = 0;
      this._url = null;

      root.querySelector('.empty').addEventListener('click', (e) => {
        e.stopPropagation();
        this._input.click();
      });
      root.querySelector('.replace').addEventListener('click', (e) => {
        e.stopPropagation();
        this._input.click();
      });
      this._input.addEventListener('change', () => {
        const f = this._input.files && this._input.files[0];
        if (f) this._ingest(f);
        this._input.value = '';
      });
    }

    connectedCallback() {
      this._cap.textContent = this.getAttribute('placeholder') || 'Drop reel video';
      if (this.getAttribute('poster')) this._video.setAttribute('poster', this.getAttribute('poster'));
      this.addEventListener('dragenter', this);
      this.addEventListener('dragover', this);
      this.addEventListener('dragleave', this);
      this.addEventListener('drop', this);
      this._load();
    }

    disconnectedCallback() {
      ['dragenter', 'dragover', 'dragleave', 'drop'].forEach((t) => this.removeEventListener(t, this));
      if (this._url) { URL.revokeObjectURL(this._url); this._url = null; }
    }

    attributeChangedCallback(name, _o, v) {
      if (name === 'placeholder') this._cap.textContent = v || 'Drop reel video';
      if (name === 'poster' && v) this._video.setAttribute('poster', v);
    }

    async _load() {
      if (!this.id) return;
      const blob = await idbGet(this.id);
      if (blob) this._show(blob);
    }

    _show(blob) {
      if (this._url) URL.revokeObjectURL(this._url);
      this._url = URL.createObjectURL(blob);
      this._video.src = this._url;
      this.setAttribute('data-filled', '');
      this._video.play().catch(() => {});
    }

    async _ingest(file) {
      if (!file || ACCEPT.indexOf(file.type) < 0) return;
      this._show(file);
      if (this.id) { try { await idbSet(this.id, file); } catch (e) {} }
    }

    handleEvent(e) {
      if (e.type === 'dragenter' || e.type === 'dragover') {
        e.preventDefault(); e.stopPropagation();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
        if (e.type === 'dragenter') this._depth++;
        this.setAttribute('data-over', '');
      } else if (e.type === 'dragleave') {
        if (--this._depth <= 0) { this._depth = 0; this.removeAttribute('data-over'); }
      } else if (e.type === 'drop') {
        e.preventDefault(); e.stopPropagation();
        this._depth = 0;
        this.removeAttribute('data-over');
        const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) this._ingest(f);
      }
    }
  }

  if (!customElements.get('reel-slot')) customElements.define('reel-slot', ReelSlot);
})();
