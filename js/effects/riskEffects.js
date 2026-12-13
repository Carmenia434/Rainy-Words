// ====================================
// js/effects/riskEffects.js — 레벨업 위협 효과: 안개/출혈/가시/보호막 단어/깜빡임 등
// ====================================

// ====================================
// 위협 효과
// ====================================
let fatigueCount = 0, typoMs = 0, bleedClock = 0, fogClock = 0, fog = null, blinkClock = 0;

function bleedPeriod(n) { return Math.round(30 * Math.pow(0.9, Math.max(0, n - 1)) * 10) / 10; }

function healFactor() { return Math.max(0.2, 1 - 0.2 * riskLevels.frailHeal); }

function rollHeal(x) {
    const v = x * healFactor();
    const f = Math.floor(v);
    return f + (Math.random() < v - f ? 1 : 0);
}

const ELITE_TRAITS = {
    ironArm: { hp: 5, speed: 0.5 }, agile: { hp: 1, speed: 1.2 },
    madness: { hp: 1, speed: 1.1 }, balance: { hp: 3, speed: 1 }
};

const TRAIT_NAMES = { ironArm: "철완", agile: "민첩", madness: "광기", balance: "균형" };

// 새로 나온 일반 단어에 위협 효과를 입힌다
function decorateNormalWord(word) {
    const parts = [];
    if (threats.eliteTrait && Math.random() < 0.25) {
        const keys = Object.keys(ELITE_TRAITS);
        const g = keys[Math.floor(Math.random() * keys.length)];
        const t = ELITE_TRAITS[g];
        word.eliteTrait = g;
        word.gimmick = g;
        word.speedMultiplier = t.speed;
        word.maxHp = word.hp = Math.ceil(word.maxHp * t.hp);
        word.attackPower = getEnemyAttackPower(g);
        word.element.children[1].classList.add("elite-grad", "elite-" + g);
        parts.push("정예 - " + TRAIT_NAMES[g]);
    }
    if (riskLevels.thorn > 0 && Math.random() < Math.min(0.3, 0.03 * riskLevels.thorn)) {
        word.thorn = true;
        word.element.classList.add("thorn");
        parts.push("🌵 가시");
    }
    if (riskLevels.wardWord > 0 && Math.random() < Math.min(0.5, 0.05 * riskLevels.wardWord)) {
        word.ward = true;
        word.element.classList.add("warded");
        parts.push("🛡 보호막");
    }
    if (riskLevels.flip > 0 && Math.random() < Math.min(0.4, 0.03 * riskLevels.flip)) {
        word.flipped = true;
        word.element.children[1].style.transform = "scaleY(-1)";
    }
    if (riskLevels.blink > 0) word.blinkOffset = Math.random() * 3000;
    word.labelParts = parts;
    if (parts.length > 0) setWordLabel(word, parts.join(" · "));
    updateWordHealth(word);
}

function thornPunish(target) {
    if (!target || !target.thorn) return;
    deathCause = "가시 돋친 단어 「" + target.text + "」(공세 반격)에게 찔렸습니다";
    const dealt = loseHp(getEnemyAttackPower());
    updateStatus();
    showDamagePopup("🌵 가시!", "block");
    if (dealt > 0) message.innerText += " 🌵 가시에 찔렸습니다! 체력 -" + fmt(dealt);
    if (hp <= 0) endGame();
}

function clearFog() {
    if (fog) { fog.el.remove(); fog = null; }
    fogClock = 0;
}

function updateRiskExtras(delta) {
    // 재생하는 단어
    if (riskLevels.regen > 0) {
        fallingWords.forEach(w => {
            if (w.type === "boss" || w.pausedByBoss || w.hp >= w.maxHp) { w.idleMs = 0; return; }
            w.idleMs = (w.idleMs || 0) + delta;
            if (w.idleMs >= 3000) {
                w.hp = Math.min(w.maxHp, w.hp + w.maxHp * 0.01 * riskLevels.regen * delta / 1000);
                updateWordHealth(w);
            }
        });
    }
    // 오타 처벌
    if (typoMs > 0) typoMs = Math.max(0, typoMs - delta);
    // 출혈
    if (riskLevels.bleed > 0) {
        bleedClock += delta;
        if (bleedClock >= bleedPeriod(riskLevels.bleed) * 1000) {
            bleedClock = 0;
            if (hp > 1) {
                hp = Math.max(1, hp - 1);
                showDamagePopup("🩸 -1");
                updateStatus();
            }
        }
    }
    // 안개
    if (riskLevels.fog > 0) {
        if (fog) {
            fog.left -= delta;
            if (fog.left <= 0) clearFog();
        } else {
            fogClock += delta;
            if (fogClock >= 10000) {
                fogClock = 0;
                const W = game.clientWidth, H = game.clientHeight;
                const fw = W * Math.min(0.6, 0.2 + 0.05 * riskLevels.fog), fh = H * 0.4;
                const el = document.createElement("div");
                el.id = "fogPatch";
                el.style.width = fw + "px"; el.style.height = fh + "px";
                el.style.left = (Math.random() * (W - fw)) + "px";
                el.style.top = (Math.random() * (H - 65 - fh)) + "px";
                game.appendChild(el);
                fog = { el, left: (3 + 0.5 * riskLevels.fog) * 1000 };
            }
        }
    }
    // 깜빡이는 단어
    if (riskLevels.blink > 0) {
        blinkClock += delta;
        const off = Math.min(1500, 200 * riskLevels.blink);
        fallingWords.forEach(w => {
            if (w.type === "boss") return;
            const hide = ((blinkClock + (w.blinkOffset || 0)) % 3000) < off;
            if (hide !== !!w.blinkHidden) {
                w.blinkHidden = hide;
                w.element.classList.toggle("blink-off", hide);
            }
        });
    }
}
