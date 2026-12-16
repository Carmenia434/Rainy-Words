// ====================================
// js/bosses/bossCommon.js — 보스 공통: 보스 생성, 공격 예고 링, 보스 효과 정리
// ====================================

function createBoss(forcedName = null, opts = {}) {
    const isTestSpawn = testBossSpawn; testBossSpawn = false;
    bossActive = true;
    bossIntroActive = true;
    bossAttackElapsed = 0;
    bossWarningElapsed = 0;
    bossWarningActive = false;
    clearBossEffects();

    // 보스전 동안 기존 적들은 숨겨 두고 움직임을 멈춘다.
    fallingWords.forEach(word => {
        word.element.style.display = "none";
        word.pausedByBoss = true;
    });

    clearInterval(spawnTimer);
    clearInterval(animationTimer);
    gameRunning = false;

    document.getElementById("eliteAlert").style.display = "none";
    clearTimeout(eliteAlertTimeout);

    // 이미 나온 보스는 제외하고 무작위 선택 (모두 나왔다면 다시 처음부터)
    let name = forcedName;
    if (!name && bossQueue[bossesDefeated]) name = bossQueue[bossesDefeated];
    if (!name) {
        let pool = bossWords.filter(n => !usedBossNames.includes(n));
        if (pool.length === 0) {
            usedBossNames = [];
            pool = bossWords;
        }
        name = pool[Math.floor(Math.random() * pool.length)];
    }
    if (!usedBossNames.includes(name)) usedBossNames.push(name);
    let bossHp = 150 + gameDifficulty() * 25;
    bossHp *= ascStatMult() * (ascOn(5) ? 1.25 : 1);
    bossHp = Math.ceil(bossHp * (1 + 0.15 * riskLevels.strongWords));

    let regretReal = false;
    if (name === "후회와 비명의 사랑") {
        regretReal = regretPrepare();
        if (!regretReal) bossHp = Math.ceil(bossHp * 0.65);
        else bossHp = Math.ceil(bossHp * 1.3); // 진짜 보스 체력 ×1.3
    }
    // 전뇌적 유희의 사역 2페이즈는 1페이즈 시작 시점의 스냅샷을 그대로 둔다 (되감기 = 보스전 처음으로)
    if (!(opts.phase === 2)) {
        snapBossStart = takeSnap();
        snapBossStart.bossName = name;
    }

    let boss = createWordObject(randomBossWord(), "boss", bossHp);
    boss.bossName = name;
    if (!isTestSpawn) recordBoss(name, false);
    boss.testSpawn = isTestSpawn;
    if (name === "후회와 비명의 사랑" && regretRun && regretRun.revives > 0) {
        boss.hp = Math.ceil(boss.maxHp * 0.5);
        updateWordHealth(boss);
    }
    setWordLabel(boss, ""); // 이름은 화면 위쪽 보스 헤더에 표시
    boss.x = game.clientWidth / 2;
    boss.y = Math.round(game.clientHeight / 2 - 35);
    boss.element.style.left = "50%";
    boss.element.style.top = boss.y + "px";
    boss.attackPower = getEnemyAttackPower() * 2 * (name === "후회와 비명의 사랑" ? 2 : 1); // 후회: 공격력 ×2

    if (name === "침묵의 지휘관") {
        boss.specialBoss = "silentCommander";
        boss.y = 70;
        boss.element.style.top = boss.y + "px";
        spawnSilentCommanderMinions(boss);
    } else {
        silentCommanderState = null;
        if (name === "전뇌적 유희의 사역") {
            boss.specialBoss = "brain";
            initBrainBoss(boss, opts.phase === 2 ? 2 : 1);
        } else if (name === "타오르는 재앙의 씨앗") {
            boss.specialBoss = "seed";
            boss.bs = { attackClock: 0, igniteClock: 0,
                        ignite: 0, kalpa: 0, extinction: 0 };
        } else if (name === "불가능의 사고와 실현") {
            boss.specialBoss = "impossible";
            initImpossibleBoss(boss);
        } else if (name === "침몰한 결핍의 파도") {
            boss.specialBoss = "wave";
            initWaveBoss(boss);
        } else if (name === HEAVEN_NAME) {
            boss.specialBoss = "heaven";
            initHeavenBoss(boss);
        } else if (name === "후회와 비명의 사랑") {
            boss.specialBoss = "regret";
            initRegretBoss(boss, regretReal);
        }
    }

    const shownName = boss.displayName || name;
    document.getElementById("bossNameText").innerText = "⚠ " + shownName + " ⚠";
    updateBossHeader(boss);
    document.getElementById("bossAlert").style.display = "block";
    message.innerText = "보스가 등장합니다! 잠시 후 전투가 시작됩니다.";

    // 보스의 대사를 한 글자씩 보여주고, 모두 보여준 2초 뒤에 보스전을 시작한다.
    const introLines = BOSS_LINES[name];
    showBossDialog("⚠ 보스 등장! ⚠", shownName,
        introLines ? introLines.intro : [["전투를 준비하세요..."]],
        dialogColor(name), () => {
        document.getElementById("bossIntroOverlay").style.display = "none";
        bossIntroActive = false;
        if (gameOver || !bossActive) return;

        gameRunning = true;
        message.innerText = "보스가 중앙에서 특수 공격을 준비합니다!";
        updateTimers();
        typing.focus();
    });
}

    // 차갑게 식은 재

function startTelegraph(word, duration, onDone, owner = null) {
    if (word.telegraph) return false;
    createAttackRing(word);
    word.telegraph = { left: duration, duration, onDone, owner };
    return true;
}

function cancelTelegraph(word) {
    word.telegraph = null;
    removeAttackRing(word);
}

function updateTelegraph(word, delta) {
    const t = word.telegraph;
    if (!t) return;
    t.left -= delta;
    if (word.ring) {
        word.ring.querySelector(".ring-fill").setAttribute(
            "stroke-dasharray", Math.max(0, t.left / t.duration) + " 1");
    }
    if (t.left <= 0) {
        word.telegraph = null;
        removeAttackRing(word);
        t.onDone();
    }
}

function bossHitPlayer(damage, text) {
    const dealt = loseHp(damage);
    updateStatus();
    message.innerText = dealt > 0
        ? text + " 체력 -" + fmt(dealt)
        : "🛡 공격을 막았습니다!";
    if (hp <= 0) endGame();
    return dealt;
}

function clearBossEffects() {
    waveCleanup();
    impDefCleanup();
    heavenCleanup();
    resetBrainFx();
    if (jamoMode) {
        jamoMode = false;
        refreshAllWordText();
    }
    fallingWords.forEach(w => {
        w.reflecting = false;
        w.element.classList.remove("reflecting");
        if (w.telegraph) cancelTelegraph(w);
    });
    setBossHud("");
    document.getElementById("formFx").style.display = "none";
    document.getElementById("bodyDark").classList.remove("show");
    playerFlame = 0;
    playerAsh = 0;
    incomingDamageBonus = 0;
    flameFxKey = "";
    document.getElementById("flameGlow").style.display = "none";
    document.getElementById("flameSymbols").style.display = "none";
}

function restoreWordsAfterBoss() {
    fallingWords.forEach(word => {
        if (word.type !== "boss" && word.pausedByBoss) {
            word.element.style.display = "";
            word.pausedByBoss = false;
        }
    });
    bossWarningActive = false;
    bossWarningElapsed = 0;
    bossAttackElapsed = 0;
    silentCommanderState = null;
    document.getElementById("bossAlert").style.display = "none";
}
