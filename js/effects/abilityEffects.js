// ====================================
// js/effects/abilityEffects.js — 레벨업 능력 효과: 연쇄/연결/번개/중독/붕대/피의 계약 등
// ====================================

// ====================================
// 능력 부가 효과 / 최대 체력(피의 계약 최종 배수)
// ====================================
let rawMaxHp = 5;

let bandageClock = 0, thiefClock = 0, revengePending = false;

let lightningCount = 0, breathCount = 0, breathShield = false;

function bloodMult() { return Math.max(0.1, 1 - 0.1 * abilityLevels.blood); }

// 최대 체력 원본값(rawMaxHp)을 바꾸고, 마지막에 피의 계약 배수를 곱해 최대 체력을 정한다.
function setRawMaxHp(value, gainHp = true) {
    const old = maxHp;
    rawMaxHp = Math.max(1, value);
    maxHp = Math.max(1, Math.round(rawMaxHp * bloodMult() * hardshipHpMult()));
    if (gainHp && maxHp > old) hp += maxHp - old;
    hp = Math.min(hp, maxHp);
}

function applyAbilityEffect(id) {
    if (id === "mind") {
        setRawMaxHp(rawMaxHp + Math.max(1, Math.round(rawMaxHp * 0.05)));
    } else if (id === "charge") {
        setRawMaxHp(rawMaxHp + Math.max(1, Math.round(rawMaxHp * 0.1)));
        hp = Math.min(maxHp, hp + Math.round(Math.ceil(maxHp * 0.1) * healFactor()));
    } else if (id === "blood") {
        setRawMaxHp(rawMaxHp);
    }
}

// 대상에 따라 달라지는 피해 배율 (속필 숙련 / 적재적소 / 사냥감 표식)
function getTargetBonus(target, gapMs) {
    let m = 1;
    if (abilityLevels.quick > 0 && gapMs >= 0 && gapMs <= 1000) m *= 1 + 0.08 * abilityLevels.quick;
    if (abilityLevels.fit > 0) m *= 1 + 0.03 * abilityLevels.fit * Array.from(target.text).length;
    if (abilityLevels.mark > 0 && (target.type === "elite" || target.type === "boss")) m *= 1.25;
    return m;
}

function zapWord(w) {
    w.element.classList.add("zapped");
    setTimeout(() => w.element && w.element.classList.remove("zapped"), 350);
}

function levelBurst() {
    fallingWords.slice().forEach(w => {
        if (w.type === "boss" || !canTakeDamage(w, false)) return;
        zapWord(w);
        dealExtraDamage(w, getAttackPower() * 1.5);
    });
    showDamagePopup("💥 멈출 수 없는 성장!", "heal");
    setTimeout(flushRewards, 0);
}

function updateAbilityExtras(delta) {
    // 중독
    let any = false;
    fallingWords.slice().forEach(w => {
        if (!w.poison || w.pausedByBoss) return;
        w.poison.left -= delta;
        w.poison.acc += delta;
        if (w.poison.acc >= 500 || w.poison.left <= 0) {
            const dt = w.poison.acc;
            w.poison.acc = 0;
            dealExtraDamage(w, w.poison.dps * dt / 1000);
            any = true;
        }
        if (fallingWords.includes(w) && w.poison && w.poison.left <= 0) {
            w.poison = null;
            w.element.classList.remove("poisoned");
        }
    });
    // 붕대
    if (abilityLevels.bandage > 0) {
        bandageClock += delta;
        if (bandageClock >= (20 - abilityLevels.bandage) * 1000) {
            bandageClock = 0;
            const h = rollHeal(1);
            if (hp < maxHp && h > 0) {
                hp = Math.min(maxHp, hp + h);
                showDamagePopup("🩹 +" + h, "heal");
                updateStatus();
            }
        }
    }
    // 시간 도둑
    if (abilityLevels.timeThief > 0) {
        thiefClock += delta;
        if (thiefClock >= 40000) {
            thiefClock = 0;
            fallingWords.forEach(w => {
                if (w.type === "boss") return;
                w.stunMs = Math.max(w.stunMs || 0, 3000);
                w.element.classList.add("stunned");
            });
            showDamagePopup("⏱ 찰나의 시간!", "heal");
        }
    }
    // 복수의 불꽃
    if (revengePending) {
        revengePending = false;
        fallingWords.slice().forEach(w => {
            if (canTakeDamage(w, false)) { zapWord(w); dealExtraDamage(w, getAttackPower() * 1.5); }
        });
        showDamagePopup("🔥 복수의 불꽃!", "heal");
        any = true;
    }
    if (any) flushRewards();
}

function showLinkLine(x1, y1, x2, y2) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const line = document.createElement("div");
    line.className = "link-line";
    line.style.left = x1 + "px";
    line.style.top = y1 + "px";
    line.style.width = len + "px";
    line.style.transform = "rotate(" + Math.atan2(y2 - y1, x2 - x1) + "rad)";
    game.appendChild(line);
    setTimeout(() => line.remove(), 560);
}

function showChainRange(x, y, radius) {
    showRange(x, y, radius, "chain-range");
}

function showRange(x, y, radius, className) {
    const circle = document.createElement("div");
    circle.className = className;
    circle.style.width = (radius * 2) + "px";
    circle.style.height = (radius * 2) + "px";
    circle.style.left = x + "px";
    circle.style.top = y + "px";
    game.appendChild(circle);
    setTimeout(() => circle.remove(), 400);
}

// 공격 성공 시 발동하는 추가 피해 능력들 (연쇄 폭발 / 연결 반응 / 암살자)
function applyAttackExtras(target, targetX, targetY, attack, targetCY) {

    // 번개: n번째 공격마다 무작위 단어에 공격력 x1 피해
    if (abilityLevels.lightning > 0) {
        const lv = abilityLevels.lightning;
        if (++lightningCount >= (lv === 1 ? 7 : 5)) {
            lightningCount = 0;
            const victims = shuffle(fallingWords.filter(w => w !== target && canTakeDamage(w, false)))
                .slice(0, lv >= 3 ? 5 : 3);
            victims.forEach(w => { zapWord(w); dealExtraDamage(w, getAttackPower() * 0.8); });
            if (victims.length > 0) message.innerText += " ⚡ 뇌격 " + victims.length + "개";
        }
    }

    // 연쇄 폭발: 공격한 단어 주변에 준 피해의 일정 비율로 광역 피해
    if (abilityLevels.chain > 0) {
        const lv = Math.min(abilityLevels.chain, CHAIN_RATIOS.length);
        const radius = 120 + (lv - 1) * 25;
        const chainDamage = attack * CHAIN_RATIOS[lv - 1];
        showChainRange(targetX, targetY, radius);

        const victims = fallingWords.filter(word => {
            const dx = word.x - targetX;
            const dy = word.y - targetY;
            return word !== target &&
                Math.sqrt(dx * dx + dy * dy) <= radius &&
                canTakeDamage(word, false);
        });
        victims.forEach(word => dealExtraDamage(word, chainDamage));
        if (victims.length > 0) {
            message.innerText += " 💥 광역 피해 " +
                fmt(chainDamage) + " (" + victims.length + "개)";
        }
    }

    // 연결 반응: 가장 가까운 단어로 이어지며, 피해는 앞 단어의 85%
    if (abilityLevels.link > 0) {
        const visited = new Set([target]);
        let from = { x: targetX, y: targetY };
        let fromCenter = { x: targetX, y: targetCY };
        let linkDamage = attack;
        let linkHits = 0;
        for (let i = 0; i < abilityLevels.link; i++) {
            linkDamage *= 0.85;
            const candidates = fallingWords
                .filter(word => !visited.has(word) && canTakeDamage(word, false))
                .sort((a, b) =>
                    Math.hypot(a.x - from.x, a.y - from.y) -
                    Math.hypot(b.x - from.x, b.y - from.y));
            if (candidates.length === 0) break;
            const next = candidates[0];
            visited.add(next);
            from = { x: next.x, y: next.y };
            const nextCenter = { x: next.x, y: next.y + next.element.offsetHeight / 2 };
            showLinkLine(fromCenter.x, fromCenter.y, nextCenter.x, nextCenter.y);
            fromCenter = nextCenter;
            dealExtraDamage(next, linkDamage);
            linkHits++;
        }
        if (linkHits > 0) {
            message.innerText += " 🔗 연결 반응 " + linkHits + "개";
        }
    }

    // 보스 보상(암살자): 무작위 다른 단어에 공격력의 30% 피해
    if (perks.assassin) {
        const candidates = fallingWords.filter(word =>
            word !== target && canTakeDamage(word, false));
        if (candidates.length > 0) {
            const pick = candidates[Math.floor(Math.random() * candidates.length)];
            dealExtraDamage(pick, attack * 0.5);
            message.innerText += " 🗡 암살 " + fmt(attack * 0.5);
        }
    }
}
