// ====================================
// js/bosses/regret.js — 보스: 후회와 비명의 사랑
// ====================================

// ====================================
// 게임 업데이트
// ====================================

// ====================================
// 후회와 비명의 사랑
// ====================================
// 시간과 조롱을 다루는 보스. 처음 쓰러지는 보스는 가짜이고, 가짜의 보상은 실제로 적용되지 않는다.
const REGRET_NAME = "후회와 비명의 사랑";

let regretRun = null;

     // 보스전 전체 진행 상태
let regretClock = null;

   // 시계 연출
let regretClockTimer = null;

let regretTrial = null;

   // 12개 단어 시련
let regretFakeTimer = null;

let regretFakeShown = null;

function regretPrepare() {
    if (!regretRun || regretRun.stage === "done") {
        regretRun = { stage: "fake", fakePerks: [], fakeThreat: null, noReward: false,
                      count: 0, revives: 0, limit: 14000 };
    } else if (regretRun.stage === "toReal" || regretRun.stage === "revive") {
        regretRun.stage = "real";
    }
    return regretRun.stage === "real";
}

function regretCleanup() {
    regretCleanupClockOnly();
    if (regretTrial) {
        regretTrial.words.forEach(w => { const i = fallingWords.indexOf(w); if (i >= 0) removeWord(i); });
        regretTrial = null;
    }
    regretRun = null;
}

// ---------- 시계 ----------
function regretClockCreate(opacity) {
    const el = document.createElement("div");
    el.id = "regretClock";
    el.style.setProperty("--bg", opacity);
    let nums = "", ticks = "";
    for (let i = 1; i <= 12; i++) {
        const a = i * 30 * Math.PI / 180;
        nums += `<text x="${100 + 76 * Math.sin(a)}" y="${100 - 76 * Math.cos(a) + 5}" text-anchor="middle" font-size="15" font-weight="bold" fill="#aef">${i}</text>`;
    }
    for (let i = 0; i < 60; i++) {
        const a = i * 6 * Math.PI / 180, r1 = i % 5 === 0 ? 88 : 91;
        ticks += `<line x1="${100 + r1 * Math.sin(a)}" y1="${100 - r1 * Math.cos(a)}" x2="${100 + 95 * Math.sin(a)}" y2="${100 - 95 * Math.cos(a)}" stroke="#7fe" stroke-width="${i % 5 === 0 ? 2 : 1}"/>`;
    }
    el.innerHTML = `<svg viewBox="0 0 200 200">
        <circle cx="100" cy="100" r="97" fill="rgba(20,0,35,.55)" stroke="#ff2bd6" stroke-width="3"/>
        ${ticks}${nums}
        <line id="rcH" x1="100" y1="100" x2="100" y2="58" stroke="#ff2bd6" stroke-width="6" stroke-linecap="round"/>
        <line id="rcM" x1="100" y1="100" x2="100" y2="34" stroke="#00e5ff" stroke-width="4" stroke-linecap="round"/>
        <line id="rcS" x1="100" y1="112" x2="100" y2="26" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
        <circle cx="100" cy="100" r="5" fill="#fff"/>
        <text id="rcLabel" x="100" y="140" text-anchor="middle" font-size="16" font-weight="bold" fill="#fff"></text>
    </svg>`;
    game.appendChild(el);
    regretClock = { el, h: el.querySelector("#rcH"), m: el.querySelector("#rcM"),
                    s: el.querySelector("#rcS"), label: el.querySelector("#rcLabel") };
    return regretClock;
}

// totalMin: 0:00부터의 분 (값이 줄어들면 시계 반대 방향으로 돈다)
function regretClockSet(totalMin) {
    const c = regretClock;
    if (!c) return;
    const hourAng = ((totalMin % 720) + 720) % 720 / 720 * 360;
    const minAng = ((totalMin % 60) + 60) % 60 / 60 * 360;
    const secAng = ((totalMin % 1) + 1) % 1 * 360;
    c.h.setAttribute("transform", `rotate(${hourAng} 100 100)`);
    c.m.setAttribute("transform", `rotate(${minAng} 100 100)`);
    c.s.setAttribute("transform", `rotate(${secAng} 100 100)`);
}

// 시계가 거꾸로 돌아 2시를 가리킨다
function regretClockRewind(ms, onDone) {
    regretCleanupClockOnly();
    regretClockCreate(0.8);
    const from = 26 * 60, to = 2 * 60;
    const start = Date.now();
    regretClockSet(from);
    regretClockTimer = setInterval(() => {
        const t = Math.min(1, (Date.now() - start) / ms);
        const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; // 가속 후 감속
        regretClockSet(from + (to - from) * e);
        if (t >= 1) {
            clearInterval(regretClockTimer);
            regretClockTimer = null;
            setTimeout(() => { if (!gameOver) onDone(); }, 900);
        }
    }, 33);
}

function regretCleanupClockOnly() {
    clearInterval(regretClockTimer);
    regretClockTimer = null;
    if (regretClock) { regretClock.el.remove(); regretClock = null; }
}

// ---------- 보스 ----------
function initRegretBoss(boss, real) {
    boss.regretReal = real;
    boss.element.style.color = "#ff2bd6";
    boss.element.style.textShadow = "0 0 6px #00f0ff, 0 0 16px #00e5ff, 0 0 32px #00b8d4";
    boss.element.style.background =
        "radial-gradient(ellipse at center, rgba(0,229,255,.4), rgba(0,229,255,0) 72%)";
    boss.element.style.padding = "6px 18px";
    boss.bs = { real, atkClock: 0, atkInterval: 5200, fast: false, fastLeft: 0, normalLeft: 7000,
                summons: [], pendingSummon: false, summonWait: 0, first: true, fakeNext: false };
}

function regretFakeHit(amount) {
    const flash = document.getElementById("damageFlash");
    flash.classList.remove("active");
    void flash.offsetWidth;
    flash.classList.add("active");
    showDamagePopup("-" + fmt(amount) + "!");
    regretFakeShown = Math.max(0, hp - amount);
    updateStatus();
    message.innerText = "💥 보스의 공격이 적중했습니다!";
    clearTimeout(regretFakeTimer);
    regretFakeTimer = setTimeout(() => {
        regretFakeShown = null;
        if (gameOver) return;
        updateStatus();
        message.innerText = "🤡 …피격된 척이었습니다. 실제 피해는 없습니다.";
    }, 1300);
}

function regretStartAttack(boss) {
    const st = boss.bs;
    const fake = Math.random() < 0.5;
    startTelegraph(boss, 1000, () => {
        if (gameOver) return;
        if (fake) { regretFakeHit(boss.attackPower || getEnemyAttackPower() * 2); return; }
        const dealt = loseHp(boss.attackPower || getEnemyAttackPower() * 2);
        updateStatus();
        message.innerText = dealt > 0 ? "💥 보스의 공격 적중! 체력 -" + dealt : "🛡 공격을 막았습니다!";
        if (hp <= 0) endGame();
    });
}

function regretSummon(boss) {
    const st = boss.bs;
    const used = new Set(fallingWords.map(w => w.text));
    const W = game.clientWidth;
    const hpValue = getBaseWordHP() * (st.real ? 2 : 1);
    // 이동 속도: 일반 이동 속도의 90% ~ 300% (단어마다 서로 다르게)
    const mults = shuffle([0, 1, 2, 3, 4, 5, 6].map(i => 0.9 + (i + Math.random()) / 7 * 2.1));
    for (let i = 0; i < 7; i++) {
        const w = createWordObject(randomWord("", 0, used), "normal", hpValue);
        used.add(w.text);
        w.regretSummon = true;
        w.noXp = true;
        w.speedMult = mults[i];
        w.x = Math.max(30, Math.min(W - 30, W * (i + 0.5) / 7 + (Math.random() - 0.5) * 30));
        w.y = 0;
        w.element.style.left = w.x + "px";
        w.element.style.top = "0px";
        st.summons.push(w);
    }
    message.innerText = "🕰 시간이 일그러지며 단어 7개가 쏟아집니다!";
}

function regretClearSummons() {
    for (let i = fallingWords.length - 1; i >= 0; i--) {
        if (fallingWords[i].regretSummon) removeWord(i);
    }
}

function updateRegretBoss(boss, delta) {
    const st = boss.bs;
    if (gameOver) return;
    updateTelegraph(boss, delta);

    // 시간 가속: 보스의 공격 주기가 빨라진다
    if (st.fast) {
        st.fastLeft -= delta;
        if (st.fastLeft <= 0) { st.fast = false; st.normalLeft = 7000; message.innerText = "⏳ 시간이 다시 정상적으로 흐릅니다."; }
    } else {
        st.normalLeft -= delta;
        if (st.normalLeft <= 0) { st.fast = true; st.fastLeft = 5000; message.innerText = "⏩ 보스가 시간을 빠르게 돌립니다! 공격 주기가 빨라집니다."; }
    }
    if (!boss.telegraph) {
        st.atkClock += delta * (st.fast ? 2.5 : 1);
        if (st.atkClock >= st.atkInterval) {
            st.atkClock = 0;
            regretStartAttack(boss);
        }
    }

    // 소환된 단어의 낙하
    st.summons = st.summons.filter(w => fallingWords.includes(w));
    for (const w of st.summons.slice()) {
        if (w.stunMs > 0) continue;
        w.y += getFallSpeed(w) * w.speedMult;
        w.element.style.top = w.y + "px";
        if (w.y > game.clientHeight - 65) {
            const damage = w.attackPower || getEnemyAttackPower() * 2; // 소환물 공격력도 ×2
            removeWord(fallingWords.indexOf(w));
            loseHp(damage);
            updateStatus();
            if (hp <= 0) { endGame(); return; }
        }
    }
    st.summons = st.summons.filter(w => fallingWords.includes(w));

    // 모두 사라지면 5초 뒤 다시 소환
    if (st.summons.length === 0 && !st.pendingSummon) {
        st.pendingSummon = true;
        st.summonWait = st.first ? 0 : 5000;
        st.first = false;
    }
    if (st.pendingSummon) {
        st.summonWait -= delta;
        if (st.summonWait <= 0) {
            st.pendingSummon = false;
            regretSummon(boss);
        }
    }

    setBossHud("<strong>" + REGRET_NAME + "</strong>" +
        (st.fast ? " · <span style='color:#00e5ff'>⏩ 시간 가속</span>" : "") +
        "<br>소환된 단어 " + st.summons.length + "/7" +
        (st.pendingSummon ? " · 다음 소환까지 " + Math.max(0, st.summonWait / 1000).toFixed(1) + "초" : ""));
}

// ---------- 처치 처리 ----------
function regretIntercept(boss) {
    regretClearSummons();
    if (!boss.regretReal) { regretFakeDefeat(boss); return true; }
    regretStartTrial(boss);
    return true;
}

function regretFakeDefeat(boss) {
    bossActive = false;
    bossIntroActive = false;
    clearTimeout(bossIntroTimeout);
    document.getElementById("bossIntroOverlay").style.display = "none";
    clearBossEffects();
    restoreWordsAfterBoss();
    regretRun.stage = "fakeReward";
    message.innerText = "🎉 보스 처치! 적들의 공격력이 " + (getEnemyAttackPower() + 1) + "로 증가했습니다!";
    pendingBossReward = {
        bossName: REGRET_NAME,
        options: shuffle(BOSS_REWARDS[REGRET_NAME]).slice(0, choiceCount()),
        threat: BOSS_THREATS[bossesDefeated] || null,
        fake: true
    };
    gameRunning = false;
    clearInterval(spawnTimer);
    clearInterval(animationTimer);
    typing.blur();
    showBossRewardScreen();
}

// 가짜 보상: 목록에는 나오지만 실제로는 적용되지 않는다
function regretChooseFake(id) {
    const reward = BOSS_REWARDS[REGRET_NAME].find(r => r.id === id);
    regretRun.fakePerks.push(reward.name);
    regretRun.fakeThreat = pendingBossReward.threat;
    regretRun.stage = "afterFake";
    regretRun.noReward = true;
    regretRun.count = 0;
    pendingBossReward = null;
    document.getElementById("upgradeScreen").style.display = "none";
    updateSkillDisplay();
    updateStatus();
    if (pendingLevelUps > 0) { showUpgradeScreen(); return; }
    message.innerText = "보스 보상을 얻었습니다!";
    gameRunning = true;
    updateTimers();
    typing.focus();
}

// 가짜 처치 후 14번째 단어가 나오면 시간이 멈춘다
function regretAfterSpawn() {
    const r = regretRun;
    if (!r || r.stage !== "afterFake" || bossActive) return;
    if (++r.count >= 14) {
        r.stage = "toReal";
        regretFreeze();
    }
}

function regretFreeze() {
    gameRunning = false;
    clearInterval(spawnTimer);
    clearInterval(animationTimer);
    typing.blur();
    typing.disabled = true;
    message.innerText = "⏸ 시간이 멈췄습니다…";
    regretClockRewind(5200, () => {
        regretCleanupClockOnly();
        regretRun.fakePerks = [];
        regretRun.fakeThreat = null;
        updateSkillDisplay();
        typing.disabled = false;
        createBoss(REGRET_NAME);
    });
}

// ---------- 부활 저지 시련 ----------
function regretStartTrial(boss) {
    bossIntroActive = false;
    clearBossEffects();
    regretRun.stage = "trial";
    regretTrial = { phase: "intro", clock: 0, limit: regretRun.limit, left: regretRun.limit, words: [] };
    typing.blur();
    typing.disabled = true;
    document.getElementById("bossNameText").innerText = "⏳ 부활을 저지하라 ⏳";
    document.getElementById("bossAlert").style.display = "block";
    regretCleanupClockOnly();
    regretClockCreate(0.8);
    regretClockSet(2 * 60);
    message.innerText = "⏸ 시간이 멈추고… 보스가 부활하려 합니다!";
}

function regretTrialBegin() {
    const t = regretTrial;
    t.phase = "run";
    typing.disabled = false;
    typing.focus();
    regretClock.el.style.setProperty("--bg", 0.45);
    const used = new Set(fallingWords.map(w => w.text));
    const W = game.clientWidth, H = game.clientHeight;
    const r = Math.min(W, H) * 0.33;
    for (let i = 0; i < 12; i++) {
        const ang = i * 30 * Math.PI / 180;
        const w = createWordObject(randomWord("", 0, used), "normal", getBaseWordHP());
        used.add(w.text);
        w.regretTrial = true;
        w.noXp = true;
        w.element.style.display = "";
        w.x = W / 2 + r * Math.sin(ang);
        w.y = H / 2 - 12 - r * Math.cos(ang);
        w.element.style.left = w.x + "px";
        w.element.style.top = w.y + "px";
        t.words.push(w);
    }
    message.innerText = "⏪ 시계가 돌아갑니다! " + (t.limit / 1000).toFixed(1) + "초 안에 모든 단어를 처치하세요!";
}

function updateRegretTrial(delta) {
    const t = regretTrial;
    if (!t || gameOver) return;
    if (t.phase === "intro") {
        t.clock += delta;
        if (t.clock >= 1300) regretTrialBegin();
        return;
    }
    t.left -= delta;
    const progress = 1 - Math.max(0, t.left) / t.limit;
    regretClockSet(2 * 60 - progress * 720); // 시계 반대 방향으로 한 바퀴
    const alive = t.words.filter(w => fallingWords.includes(w)).length;
    regretClock.label.textContent = Math.max(0, t.left / 1000).toFixed(1) + "s";
    setBossHud("<strong>부활 저지</strong> · 남은 시간 " + Math.max(0, t.left / 1000).toFixed(1) +
        "초 · 남은 단어 " + alive + "/12" + (regretRun.revives > 0 ? " · 부활 " + regretRun.revives + "회" : ""));
    if (alive === 0) { regretTrialSuccess(); return; }
    if (t.left <= 0) regretTrialFail();
}

function regretTrialEnd() {
    const t = regretTrial;
    regretTrial = null;
    t.words.forEach(w => { const i = fallingWords.indexOf(w); if (i >= 0) removeWord(i); });
    regretCleanupClockOnly();
    typing.disabled = false;
}

function regretTrialFail() {
    regretTrialEnd();
    regretRun.revives++;
    regretRun.limit = Math.round(regretRun.limit * 1.14);
    regretRun.stage = "revive";
    bossActive = false;
    message.innerText = "💀 부활을 막지 못했습니다! 보스가 되살아납니다…";
    createBoss(REGRET_NAME);
}

function regretTrialSuccess() {
    regretTrialEnd();
    regretRun.stage = "done";
    regretRun.noReward = false;
    message.innerText = "✨ 부활을 저지했습니다!";
    handleBossDefeat({ bossName: REGRET_NAME, specialBoss: "regret", regretFinal: true, type: "boss" });
}
