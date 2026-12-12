/**
 * router.js — Ekran Yönetimi & Global Uygulama Durumu
 *
 * Sorumluluk: 
 *   - Ekranlar arası geçiş
 *   - Toast bildirimleri
 *   - Paylaşılan uygulama durumu
 *   - Ortak yardımcılar (titreşim, bölüm metni / metre biçimi)
 *
 * Tarsus Devlet Hastanesi AR Navigasyon Sistemi
 */

/* ── Uygulama Durumu (Global State) ── */
const AppState = {
    activeRoute:    null,   // Seçili rota objesi
    arLegs:         [],     // Aktif AR bacakları
    legIdx:         0,      // Mevcut bacak indeksi
    arActive:       false,  // AR kamerası açık mı?
    tickRafId:      null,   // requestAnimationFrame ID
    arStartTime:    null,   // AR başlangıç zamanı
    totalDist:      0,      // Toplam rota mesafesi (metre)
};

/* ── Ekran Geçişi ── */
function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    const target = document.getElementById(id);
    if (target) {
        target.classList.add('active');
        target.scrollTop = 0;
    }
    window.scrollTo(0, 0);
}

/* ── Toast Bildirimi ── */
let _toastTimer = null;

function showToast(message) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(_toastTimer);
    _toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

/* ── Haptic Geri Bildirim ── */
function vibrate(pattern) {
    // Erişilebilirlik > Titreşim kapalıysa hiçbir yerde titreşim verilmez (js/a11y.js)
    if (typeof a11yVibrationEnabled === 'function' && !a11yVibrationEnabled()) return;
    if ('vibrate' in navigator) {
        navigator.vibrate(pattern);
    }
}

/* ── Bölüm (bacak) metni: ekranda ve ekran okuyucuda gösterilecek hali ──
   hospital-data.js talimatları "4.5 metre ilerleyin ⬆️" biçiminde tutulur; emoji atılır,
   ondalık ayırıcı Türkçe olur ("4,5 metre ilerleyin"). */
function formatLegText(text) {
    return (text || '')
        .replace(/[\p{Extended_Pictographic}️‍]/gu, '')
        .replace(/(\d)\.(\d)/g, '$1,$2')
        .replace(/\s+/g, ' ')
        .trim();
}

/* ── Metre biçimi: 4.5 → "4,5 m", 17.25 → "17,25 m" ── */
function formatMeters(meters) {
    return `${meters.toLocaleString('tr-TR', { maximumFractionDigits: 2 })} m`;
}

/* ── Başlangıçta URL parametrelerini işle ──
   ?done=<rotaId>  → ar.html'den dönüş, tamamlandı bildirimi
   ?screen=list    → PWA manifest kısayolu ("Rota Listesi") doğrudan listeyi açar */
function handleReturnParam() {
    const params = new URLSearchParams(location.search);
    const doneId = params.get('done');
    const screen = params.get('screen');

    if (!doneId && !screen) return false;

    // Parametreyi adres çubuğundan temizle; yenilemede tekrar tetiklenmesin
    history.replaceState(null, '', 'index.html');

    if (doneId) {
        renderList();
        showScreen('s-routes');

        const doneRoute = NAV_ROUTES.find(r => r.id === doneId);
        if (doneRoute) {
            setTimeout(() => showToast(`✓ ${doneRoute.shortName || doneRoute.name} tamamlandı`), 350);
        }
        return true;
    }

    if (screen === 'list') {
        renderList();
        showScreen('s-routes');
        return true;
    }

    return false;
}
