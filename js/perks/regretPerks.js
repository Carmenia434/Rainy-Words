// ====================================
// js/perks/regretPerks.js — 보스 보상: 후회와 비명의 사랑 (되감기/파티/장난감/각본)
// ====================================

// ---- 다시 돌아갈 시간이다! ----
let rewindUsed = false;

let snapBossStart = null, snapLastBoss = null;

function takeSnap() {
    return {
        score, hp, maxHp, rawMaxHp, level, xp, stage, spawnedCount, killedCount, elitePity, bossesDefeated,
        abilityLevels: Object.assign({}, abilityLevels),
        riskLevels: Object.assign({}, riskLevels),
        usedBossNames: usedBossNames.slice(),
        defeatedBossNames: defeatedBossNames.slice(),
        threats: Object.assign({}, threats),
        regret: regretRun ? JSON.parse(JSON.stringify(regretRun)) : null
    };
}

function tryRewind() {
    if (!perks.rewind || rewindUsed || gameOver) return false;
    const inBoss = bossActive;
    const snap = inBoss ? snapBossStart : snapLastBoss;
    if (!snap) return false;
    const bossName = inBoss ? (fallingWords.find(w => w.type === "boss") || {}).bossName || snap.bossName : null;
    rewindUsed = true;
    clearTimeout(bossIntroTimeout);
    regretCleanupClockOnly();
    clearTimeout(regretFakeTimer);
    regretTrial = null;
    clearBossEffects();
    for (let i = fallingWords.length - 1; i >= 0; i--) removeWord(i);
    partyClear();
    document.getElementById("bossIntroOverlay").style.display = "none";
    document.getElementById("bossAlert").style.display = "none";
    score = snap.score; hp = snap.hp; maxHp = snap.maxHp; rawMaxHp = snap.rawMaxHp; level = snap.level; xp = snap.xp;
    stage = snap.stage; spawnedCount = snap.spawnedCount; killedCount = snap.killedCount; bossPending = false; elitePity = snap.elitePity;
    bossesDefeated = snap.bossesDefeated;
    abilityLevels = Object.assign({}, snap.abilityLevels);
    riskLevels = Object.assign({}, snap.riskLevels);
    usedBossNames = snap.usedBossNames.slice();
    defeatedBossNames = snap.defeatedBossNames.slice();
    threats = Object.assign({}, snap.threats);
    regretRun = snap.regret ? JSON.parse(JSON.stringify(snap.regret)) : null;
    pendingLevelUps = 0; rewardXP = 0; defeatedBossWords = [];
    bossActive = false; bossIntroActive = false;
    combo = 0;
    typing.disabled = false;
    gameRunning = true;
    updateSkillDisplay();
    updateStatus();
    showDamagePopup("⏪ 시간 역행!", "heal");
    message.innerText = "⏪ 다시 돌아갈 시간이다! " + (inBoss ? "보스전 시작 시점으로 돌아갑니다." : "마지막 보스 처치 직후로 돌아갑니다.");
    updateTimers();
    typing.focus();
    if (inBoss && bossName) createBoss(bossName);
    return true;
}

// ---- 멈추지 않는 파티야! ----
const RAINBOW = [["빨강", "#ff4040"], ["주황", "#ff9a2e"], ["노랑", "#ffe14d"], ["초록", "#3ddc6a"],
                 ["파랑", "#3d8bff"], ["남색", "#7a6cff"], ["보라", "#b45cff"]];

let party = null;

          // 지금 나와 있는 단어들
let partyCooldown = 30000;

 // 다음 등장까지
let fireworkLeft = 0, fireworkAcc = 0;

function partyClear() {
    if (party) { party.words.forEach(w => w.el.remove()); party = null; }
    document.querySelectorAll(".firework").forEach(e => e.remove());
    fireworkLeft = 0; fireworkAcc = 0; partyCooldown = 30000;
}

function partySpawn() {
    const used = new Set(fallingWords.map(w => w.text));
    const W = game.clientWidth, H = game.clientHeight;
    const words = [];
    for (let i = 0; i < 7; i++) {
        const text = randomWord("", 0, used);
        used.add(text);
        const el = document.createElement("div");
        el.className = "partyWord";
        el.style.color = RAINBOW[i][1];
        el.style.borderColor = RAINBOW[i][1];
        el.textContent = displayText(text);
        let x, y, tries = 0;
        do {
            x = 60 + Math.random() * (W - 120);
            y = 50 + Math.random() * (H - 170);
        } while (tries++ < 30 && words.some(w => Math.abs(w.x - x) < 110 && Math.abs(w.y - y) < 36));
        el.style.left = x + "px";
        el.style.top = y + "px";
        game.appendChild(el);
        words.push({ text, el, x, y });
    }
    party = { words, next: 0, life: 24000 };
    message.innerText = "🎉 파티 단어 7개! 무지개 순서(빨-주-노-초-파-남-보)로 입력하세요!";
}

function partyHandleInput(inputWord) {
    if (!party) return false;
    const w = party.words.find(p => p.text === inputWord);
    if (!w) return false;
    clearTyping();
    if (party.words.indexOf(w) !== party.next) {
        message.innerText = "🌈 순서가 다릅니다! 다음은 " + RAINBOW[party.next][0] + "입니다.";
        return true;
    }
    w.el.classList.add("done");
    setTimeout(() => w.el.remove(), 300);
    party.next++;
    if (party.next >= 7) {
        party = null;
        partyCooldown = 35000;
        fireworkLeft = 14000;
        fireworkAcc = 0;
        message.innerText = "🎆 멈추지 않는 파티! 14초간 불꽃놀이가 터집니다!";
    }
    return true;
}

function partyPossible(prefix) {
    return !!party && party.words.some(p => p.text.startsWith(prefix));
}

function fireworkBurst() {
    const W = game.clientWidth, H = game.clientHeight;
    const x = Math.random() * W, y = Math.random() * (H - 60);
    const r = 50 + Math.random() * 110;
    const el = document.createElement("div");
    el.className = "firework";
    el.style.left = x + "px"; el.style.top = y + "px";
    el.style.width = el.style.height = (r * 2) + "px";
    const hue = Math.floor(Math.random() * 360);
    el.style.background = "radial-gradient(circle, hsla(" + hue + ",100%,70%,.9) 0%, hsla(" + hue + ",100%,60%,.35) 45%, transparent 70%)";
    game.appendChild(el);
    setTimeout(() => el.remove(), 600);
    const dmg = getAttackPower() * 1.4;
    fallingWords.slice().forEach(w => {
        if (w.pausedByBoss || w.ally) return;
        const cx = w.x, cy = w.y + w.element.offsetHeight / 2;
        if (Math.hypot(cx - x, cy - y) <= r) dealExtraDamage(w, dmg);
    });
}

function updatePartyTick(delta) {
    if (!perks.party) return;
    if (fireworkLeft > 0) {
        fireworkLeft -= delta;
        fireworkAcc += delta;
        while (fireworkAcc >= 410) { fireworkAcc -= 410; fireworkBurst(); }
    }
    if (party) {
        party.life -= delta;
        if (party.life <= 0) {
            party.words.forEach(w => w.el.remove());
            party = null;
            partyCooldown = 20000;
        }
    } else if (!bossIntroActive && !regretTrial) {
        partyCooldown -= delta;
        if (partyCooldown <= 0) partySpawn();
    }
    if (fireworkLeft > 0 || fireworkAcc > 0) flushRewards();
}

// ---- 너희는 장난감이잖아! (태엽 장난감) ----
function toyOnKill(result) {
    if (!perks.toy || result.type !== "normal" || result.noXp || result.toyed) return;
    if (Math.random() >= 0.14) return;
    const cand = fallingWords.filter(w => w.type === "normal" && !w.noXp && !w.pausedByBoss &&
        !w.toyed && !w.isCommanderMinion && !w.waveClone);
    if (cand.length === 0) return;
    const t = cand.reduce((a, b) => (b.y > a.y ? b : a));
    t.toyed = true;
    t.stunMs = Math.max(t.stunMs || 0, 4100);
    t.hp = Math.max(1, Math.ceil(t.hp / 2));
    updateWordHealth(t);
    t.element.classList.add("toy");
    setTimeout(() => t.element && t.element.classList.remove("toy"), 4100);
    showDamagePopup("🧸 장난감!", "heal");
}

// ---- 이게 바로 멋있는 각본이다! ----
let scriptQueue = [];

function showPickScreen(title, desc, options, onPick) {
    const container = document.getElementById("upgradeCards");
    container.innerHTML = "";
    document.getElementById("upgradeTitle").innerText = title;
    document.getElementById("upgradeDesc").innerText = desc;
    options.forEach(reward => {
        const card = document.createElement("div");
        card.className = "upgradeCard bossReward rar-legacy";
        card.innerHTML = `<div class="rar-tag">✦ 유산 · 각본</div><h3>${reward.name}</h3>
            <p class="benefit">◆ 보상<br>${reward.description}</p>
            <div class="current-level">선택하기</div>`;
        card.addEventListener("click", () => onPick(reward));
        container.appendChild(card);
    });
    document.getElementById("upgradeScreen").style.display = "flex";
}

function scriptNext() {
    if (scriptQueue.length === 0) {
        document.getElementById("upgradeScreen").style.display = "none";
        finishBossReward();
        return;
    }
    const q = scriptQueue.shift();
    showPickScreen("이게 바로 멋있는 각본이다!", q.title, q.options, reward => {
        applyPerk(reward.id);
        scriptNext();
    });
}

function scriptStart(bossName) {
    scriptQueue = [];
    const own = (BOSS_REWARDS[bossName] || []).filter(r => !perks[r.id]);
    if (own.length > 0) scriptQueue.push({ title: bossName + "의 남은 보상 중 1개를 더 선택하세요.", options: own });
    defeatedBossNames.forEach(n => {
        const rest = shuffle((BOSS_REWARDS[n] || []).filter(r => !perks[r.id])).slice(0, 3);
        if (rest.length > 0) scriptQueue.push({ title: n + "의 고르지 않은 보상 중 1개를 선택하세요.", options: rest });
    });
    scriptNext();
}
