// ====================================
// js/perks/wavePerks.js — 보스 보상: 침몰한 결핍의 파도 (심층적 파도)
// ====================================

// ====================================
// 매 틱: 무적/기절/최후의 보루/아군 병사
// ====================================

// ====================================
// 심층적 파도 (침몰한 결핍의 파도 보상)
// ====================================
const DEEP_WAVE_SPEED = 0.74;

 // px/ms (화면을 약 0.9초에 통과)

function startDeepWave() {
    if (deepWave) deepWave.el.remove();
    const el = document.createElement("div");
    el.className = "deepWave";
    const band = game.clientHeight * 0.33;
    el.style.height = band + "px";
    el.style.top = game.clientHeight + "px";
    game.appendChild(el);
    deepWave = { el, band, top: game.clientHeight, hit: new Set() };
    message.innerText = "🌊 심층적 파도가 몰려옵니다!";
}

function updateDeepWave(delta) {
    const w = deepWave;
    if (!w) return;
    w.top -= DEEP_WAVE_SPEED * delta;
    w.el.style.top = w.top + "px";
    const dmg = getAttackPower() * 1.42;
    fallingWords.slice().forEach(word => {
        if (word.type !== "normal" || word.element.style.display === "none") return;
        const h = word.element.offsetHeight;
        const touched = word.y + h >= w.top && word.y <= w.top + w.band;
        if (!touched) return;
        // 파도의 앞면이 단어를 위로 밀어낸다
        word.y = Math.max(0, Math.min(word.y, w.top - h));
        word.element.style.top = word.y + "px";
        if (!w.hit.has(word)) {
            w.hit.add(word);
            dealExtraDamage(word, dmg);
        }
    });
    if (w.top + w.band < 0) {
        w.el.remove();
        deepWave = null;
    }
}
