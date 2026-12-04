/**
 * a11y.js — Erişilebilirlik tercihleri ve menüsü
 *
 * Tercihler cihazda (localStorage) saklanır ve <html> öğesine yansıtılır; böylece CSS
 * (css/accessibility.css, tokens.css --fs) ve diğer betikler aynı kaynaktan okur:
 *   font      → --fs çarpanı (yazı boyutu)       normal | large | xlarge | xxlarge
 *   contrast  → data-contrast                     normal | high
 *   motion    → data-motion                       normal | reduce
 *   touch     → data-touch                        normal | large
 *   spacing   → data-spacing                      normal | wide
 *   voice     → sesli yönlendirme (speechSynthesis) off | on
 *   vibration → titreşim                          on | off
 *   turnWait  → sağa/sola dönüş bekleme süresi    5 | 10 | 15 (sn)
 *
 * Bu dosya <head>'de yüklenir: tercihler ilk çizimden önce uygulanır (yanıp sönme olmaz).
 * Menü (çekmece) DOM hazır olunca bağlanır.
 * Dışa açılan: a11yVibrationEnabled(), a11yTurnWaitSec(), a11ySpeak(text)
 * Tarsus Devlet Hastanesi AR Navigasyon Sistemi
 */

const A11Y_KEY = 'ar_a11y';

const A11Y_FONT_SCALE = { normal: 1, large: 1.15, xlarge: 1.3, xxlarge: 1.5 };

const A11Y_DEFAULTS = Object.freeze({
    font: 'normal', contrast: 'normal', motion: 'normal', touch: 'normal',
    spacing: 'normal', voice: 'off', vibration: 'on', turnWait: 5
});

/** Her tercih için izin verilen değerler (kayıtlı veri bozuksa varsayılana düşülür) */
const A11Y_VALID = Object.freeze({
    font:      Object.keys(A11Y_FONT_SCALE),
    contrast:  ['normal', 'high'],
    motion:    ['normal', 'reduce'],
    touch:     ['normal', 'large'],
    spacing:   ['normal', 'wide'],
    voice:     ['off', 'on'],
    vibration: ['on', 'off'],
    turnWait:  [5, 10, 15]
});

/** Anahtar (switch) satırları: tercih → "açık" sayılan değer */
const A11Y_SWITCH_ON = Object.freeze({
    contrast: 'high', motion: 'reduce', touch: 'large', spacing: 'wide', voice: 'on', vibration: 'on'
});

let _a11y = _a11yLoad();
_a11yApply();

/* ── Saklama ── */
function _a11yLoad() {
    const out = { ...A11Y_DEFAULTS };
    try {
        const saved = JSON.parse(localStorage.getItem(A11Y_KEY) || '{}');
        for (const k of Object.keys(A11Y_DEFAULTS)) {
            if (A11Y_VALID[k].includes(saved[k])) out[k] = saved[k];
        }
    } catch (e) { /* gizli mod / bozuk kayıt: varsayılanlar */ }
    return out;
}

function _a11ySave() {
    try { localStorage.setItem(A11Y_KEY, JSON.stringify(_a11y)); } catch (e) { /* gizli mod */ }
}

/* ── Tercihleri sayfaya uygula ── */
function _a11yApply() {
    const root = document.documentElement;
    root.style.setProperty('--fs', String(A11Y_FONT_SCALE[_a11y.font]));
    root.dataset.font     = _a11y.font;
    root.dataset.contrast = _a11y.contrast;
    root.dataset.motion   = _a11y.motion;
    root.dataset.touch    = _a11y.touch;
    root.dataset.spacing  = _a11y.spacing;
}

/* ════════════════════════════════════════════════════
   DİĞER BETİKLERİN OKUDUĞU DEĞERLER
════════════════════════════════════════════════════ */
function a11yVibrationEnabled() { return _a11y.vibration === 'on'; }
function a11yTurnWaitSec()      { return _a11y.turnWait; }
function a11yMotionReduced()    { return _a11y.motion === 'reduce'; }

/** Duyuruyu sesli okur (tercih açıksa). Emoji ve ok simgeleri okunmaz. */
function a11ySpeak(text) {
    if (_a11y.voice !== 'on' || !text || !('speechSynthesis' in window)) return;
    const clean = String(text)
        .replace(/[\u{1F000}-\u{1FFFF}\u{2190}-\u{21FF}\u{2600}-\u{27BF}️]/gu, '')
        .replace(/\s+/g, ' ').trim();
    if (!clean) return;
    try {
        const synth = window.speechSynthesis;
        synth.cancel();   // Eski cümle yenisini geciktirmesin
        const u = new SpeechSynthesisUtterance(clean);
        u.lang = 'tr-TR';
        const voice = synth.getVoices().find(v => /^tr(-|_|$)/i.test(v.lang));
        if (voice) u.voice = voice;
        u.rate = 0.95;
        synth.speak(u);
    } catch (e) { /* konuşma desteklenmiyor */ }
}

/* ════════════════════════════════════════════════════
   MENÜ (ÇEKMECE)
════════════════════════════════════════════════════ */
let _a11yBackdrop, _a11yDrawer, _a11yOpener;

function _a11yBindMenu() {
    _a11yBackdrop = document.getElementById('a11y-backdrop');
    _a11yDrawer   = document.getElementById('a11y-drawer');
    if (!_a11yBackdrop || !_a11yDrawer) return;

    document.querySelectorAll('[data-a11y-open]').forEach(btn =>
        btn.addEventListener('click', () => openA11yMenu(btn)));
    document.getElementById('btn-a11y-close').addEventListener('click', closeA11yMenu);
    _a11yBackdrop.addEventListener('click', closeA11yMenu);
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && _a11yDrawer.classList.contains('open')) closeA11yMenu();
    });

    // Seçenek grupları (yazı boyutu, dönüş süresi)
    _a11yDrawer.querySelectorAll('[data-a11y-group]').forEach(group => {
        const key = group.dataset.a11yGroup;
        group.addEventListener('click', e => {
            const btn = /** @type {HTMLElement|null} */ (e.target instanceof Element ? e.target.closest('[data-value]') : null);
            if (!btn) return;
            const raw = btn.dataset.value;
            _a11ySet(key, key === 'turnWait' ? Number(raw) : raw);
        });
        // Ok tuşlarıyla seçenekler arasında gezinme (radyo grubu davranışı)
        group.addEventListener('keydown', e => {
            if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
            const items = Array.from(group.querySelectorAll('[data-value]'));
            const i = items.indexOf(/** @type {HTMLElement} */ (document.activeElement));
            if (i < 0) return;
            e.preventDefault();
            const next = items[(i + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length];
            next.focus();
            next.click();
        });
    });

    // Anahtarlar
    _a11yDrawer.querySelectorAll('[data-a11y-switch]').forEach(row =>
        row.addEventListener('click', () => {
            const key = /** @type {HTMLElement} */ (row).dataset.a11ySwitch;
            const on = A11Y_SWITCH_ON[key];
            const off = A11Y_VALID[key].find(v => v !== on);
            _a11ySet(key, _a11y[key] === on ? off : on);
        }));

    document.getElementById('btn-a11y-reset').addEventListener('click', () => {
        _a11y = { ...A11Y_DEFAULTS };
        _a11ySave(); _a11yApply(); _a11yRender();
        if (typeof showToast === 'function') showToast('Erişilebilirlik ayarları sıfırlandı');
    });

    _a11yRender();
}

function _a11ySet(key, value) {
    if (!A11Y_VALID[key] || !A11Y_VALID[key].includes(value) || _a11y[key] === value) return;
    _a11y[key] = value;
    _a11ySave();
    _a11yApply();
    _a11yRender();
    if (key === 'voice' && value === 'on') a11ySpeak('Sesli yönlendirme açıldı.');
    if (key === 'vibration' && value === 'on' && 'vibrate' in navigator) navigator.vibrate(80);
}

/** Çekmecedeki tüm kontrollerin durumunu tercihlerle eşitler */
function _a11yRender() {
    if (!_a11yDrawer) return;
    _a11yDrawer.querySelectorAll('[data-a11y-group]').forEach(group => {
        const key = /** @type {HTMLElement} */ (group).dataset.a11yGroup;
        group.querySelectorAll('[data-value]').forEach(btn => {
            const on = String(_a11y[key]) === /** @type {HTMLElement} */ (btn).dataset.value;
            btn.setAttribute('aria-checked', on ? 'true' : 'false');
            btn.setAttribute('tabindex', on ? '0' : '-1');   // Grupta tek Tab durağı
        });
    });
    _a11yDrawer.querySelectorAll('[data-a11y-switch]').forEach(row => {
        const key = /** @type {HTMLElement} */ (row).dataset.a11ySwitch;
        row.setAttribute('aria-checked', _a11y[key] === A11Y_SWITCH_ON[key] ? 'true' : 'false');
    });
    // Konuşma desteklenmiyorsa sesli yönlendirme anahtarı pasifleşir ve nedeni söylenir
    const voiceRow = _a11yDrawer.querySelector('[data-a11y-switch="voice"]');
    if (voiceRow && !('speechSynthesis' in window)) {
        voiceRow.setAttribute('aria-disabled', 'true');
        const d = voiceRow.querySelector('.settings-switch-desc');
        if (d) d.textContent = 'Bu cihaz sesli okumayı desteklemiyor.';
    }
}

function openA11yMenu(opener) {
    if (!_a11yDrawer) return;
    _a11yOpener = opener || document.activeElement;
    _a11yBackdrop.style.display = 'block';
    _a11yDrawer.hidden = false;
    // Bir sonraki çizimde sınıf eklenir: geçiş animasyonu oynasın
    requestAnimationFrame(() => {
        _a11yBackdrop.classList.add('visible');
        _a11yDrawer.classList.add('open');
        _a11yDrawer.style.transform = 'translateY(0)';
    });
    if (window.lucide) lucide.createIcons({ root: _a11yDrawer });
    setTimeout(() => document.getElementById('btn-a11y-close').focus(), 50);
}

function closeA11yMenu() {
    if (!_a11yDrawer) return;
    _a11yDrawer.classList.remove('open');
    _a11yDrawer.style.transform = 'translateY(100%)';
    _a11yBackdrop.classList.remove('visible');
    setTimeout(() => {
        _a11yBackdrop.style.display = 'none';
        _a11yDrawer.hidden = true;
    }, 300);
    if (_a11yOpener && typeof _a11yOpener.focus === 'function') _a11yOpener.focus();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _a11yBindMenu);
else _a11yBindMenu();
