// ====================================
// js/core/flow.js — 경험치/레벨업, 보스 처치·보상 화면, 능력·위협 선택, 종료·재시작
// ====================================

function getRequiredXP() {
    let need = 20 + (level - 1) * 10;
    if (ascOn(2) && bossesDefeated >= 2) need = Math.round(need * 1.5);   // 승천 2
    return need;
}

// ====================================
// 후회와 비명의 사랑 보상
// ====================================
function choiceCount() { return perks.script ? 4 : 3; }

function pickAbilityCards(count) {
    let avail = abilities.filter(a => abilityLevels[a.id] < a.max);
    if (avail.length === 0) return shuffle(INFINITE_ABILITIES.slice()).slice(0, count);
    const picked = [];
    while (picked.length < count && avail.length > 0) {
        const present = Object.keys(RARITY).filter(r => avail.some(a => a.rarity === r));
        let roll = Math.random() * present.reduce((s, r) => s + RARITY[r].weight, 0);
        let rarity = present[present.length - 1];
        for (const r of present) { roll -= RARITY[r].weight; if (roll < 0) { rarity = r; break; } }
        const pool = avail.filter(a => a.rarity === rarity);
        const a = pool[Math.floor(Math.random() * pool.length)];
        picked.push(a);
        avail = avail.filter(x => x !== a);
    }
    return picked;
}

// ====================================
// 경험치 획득 및 레벨업
// ====================================

function addXP(amount) {

    xp += amount;
    let gainedLevels = 0;

    // 고난: 혈공 — 이번 스테이지 동안 레벨업 불가 (경험치는 쌓임)
    if (hardshipOn("blood")) { updateStatus(); return; }

    while (xp >= getRequiredXP()) {

        xp -= getRequiredXP();

        level++;

        // 레벨업 시 현재 체력과 최대 체력이 각각 3 증가 (피의 계약 배수는 최종 단계에서 적용)
        setRawMaxHp(rawMaxHp + LEVEL_HP_GAIN);
        blessOnLevelUp();

        pendingLevelUps += bloodDouble ? 2 : 1;
        gainedLevels++;
    }

    if (abilityLevels.lvBurst > 0) {
        for (let i = 0; i < gainedLevels; i++) levelBurst();
    }

    updateStatus();

    if (pendingLevelUps > 0 && !pendingBossReward) {

        gameRunning = false;

        clearInterval(spawnTimer);
        clearInterval(animationTimer);

        typing.blur();

        showUpgradeScreen();
    }
}

// 이번 이벤트에서 모인 보상(처치 경험치/보스 처치)을 한꺼번에 반영
function flushRewards() {
    const bosses = defeatedBossWords;
    defeatedBossWords = [];
    if (bosses.length > 0) handleBossDefeat(bosses[0]);

    if (rewardXP > 0) {
        const gain = Math.round(rewardXP * (1 + 0.2 * abilityLevels.greed + 0.05 * abilityLevels.mind) *
            Math.max(0.2, 1 - 0.04 * riskLevels.xpTax) * blessXpMult() * startXpMult() * (abilityLevels.lvBurst > 0 ? 1.3 : 1));
        rewardXP = 0;
        addXP(gain);
    }
    rewardXP = 0;

    updateStatus();
    if (hp <= 0) endGame();
}

// ====================================
// 레벨업 선택창
// ====================================

// ====================================
// 보스 처치 / 보상
// ====================================

function handleBossDefeat(boss) {
    if (boss.specialBoss === "regret" && !boss.regretFinal) { regretIntercept(boss); return; }
    if (boss.specialBoss === "brain" && boss.bs && boss.bs.phase === 1) { brainIntercept(boss); return; }
    bossesDefeated++;
    if (!boss.testSpawn) recordBoss(boss.bossName, true);
    if (!defeatedBossNames.includes(boss.bossName)) defeatedBossNames.push(boss.bossName);
    bossActive = false;
    bossIntroActive = false;
    silentCommanderState = null;
    clearTimeout(bossIntroTimeout);
    document.getElementById("bossIntroOverlay").style.display = "none";

    clearBossEffects();

    // 지휘관 예하 병사가 남아 있다면 함께 정리
    for (let i = fallingWords.length - 1; i >= 0; i--) {
        if (fallingWords[i].isCommanderMinion) removeWord(i);
    }
    restoreWordsAfterBoss();

    // 격파 대사를 보여준 뒤 보상(또는 클리어)으로 진행
    showBossOutro(boss, () => afterBossDefeat(boss));
}

function afterBossDefeat(boss) {
    // 보스를 모두 처치하면 게임 클리어
    if (!boss.testSpawn && bossesDefeated >= bossClearCount()) { gameClear(); return; }

    message.innerText =
        "🎉 보스 처치! 적들의 공격력이 " +
        getEnemyAttackPower() + "로 증가했습니다!";

    const pool = (BOSS_REWARDS[boss.bossName] || []).filter(r => !perks[r.id] && !(ascOn(8) && r.id === "script"));
    const options = shuffle(pool).slice(0, choiceCount());
    if (options.length === 0) {
        // 보상이 없는 보스: 바로 다음 구간으로 진행
        snapLastBoss = takeSnap();
        gameRunning = true;
        updateTimers();
        typing.focus();
        return;
    }

    pendingBossReward = {
        bossName: boss.bossName,
        options,
        threat: BOSS_THREATS[bossesDefeated - 1] || null
    };

    gameRunning = false;
    clearInterval(spawnTimer);
    clearInterval(animationTimer);
    typing.blur();
    showBossRewardScreen();
}

function gameClear() {
    gameOver = true;
    gameRunning = false;
    clearInterval(spawnTimer);
    clearInterval(animationTimer);
    typing.blur();
    typing.disabled = true;
    const prevCleared = saveData.clearedAsc;
    recordRunEnd(true);
    message.innerText = "🎉 GAME CLEAR! 최종 점수: " + score;
    document.getElementById("clearScore").innerText = "최종 점수: " + score +
        (ascension > prevCleared && ascension < ASC_MAX ? "  ·  🔓 승천 " + (ascension + 1) + " 해금!" : "");
    document.getElementById("clearOverlay").style.display = "flex";
}

function showBossRewardScreen() {
    clearFog();
    const info = pendingBossReward;
    const container = document.getElementById("upgradeCards");
    container.innerHTML = "";

    document.getElementById("upgradeTitle").innerText = "BOSS 보상!";
    document.getElementById("upgradeDesc").innerText =
        info.bossName + " 처치! 보상 1개를 선택하세요. (위험은 고정됩니다)";

    // 승천 8: 보스 보상은 1개만 소유 — 이미 있으면 '능력 유지' 선택지를 추가
    const ownedId = ascOn(8) && !info.fake ? ownedBossPerks()[0] : null;
    if (ownedId) {
        document.getElementById("upgradeDesc").innerText =
            "⚠ 보스 능력은 여러 개를 가질 수 없습니다! 새 능력을 고르면 기존 능력은 사라집니다.";
        const own = findReward(ownedId);
        const keep = document.createElement("div");
        keep.className = "upgradeCard bossReward rar-common";
        keep.innerHTML = `
            <div class="rar-tag">보유 중</div>
            <h3>능력 유지</h3>
            <p class="benefit">◆ ${own.name}<br>${own.description}</p>
            <div class="divider"></div>
            <p class="risk">◆ 위험 (고정)<br>${info.threat ? info.threat.name + "<br>" + info.threat.description : "없음"}</p>
            <div class="current-level">유지하기</div>
        `;
        keep.addEventListener("click", () => chooseBossReward(null));
        container.appendChild(keep);
    }

    info.options.forEach(reward => {
        const card = document.createElement("div");
        card.className = "upgradeCard bossReward rar-legacy";
        card.innerHTML = `
            <div class="rar-tag">✦ 유산</div>
            <h3>${reward.name}</h3>
            <p class="benefit">◆ 보상<br>${reward.description}</p>
            <div class="divider"></div>
            <p class="risk">◆ 위험 (고정)<br>${info.threat
                ? info.threat.name + "<br>" + info.threat.description
                : "없음"}</p>
            <div class="current-level">선택하기</div>
        `;
        card.addEventListener("click", () => chooseBossReward(reward.id));
        container.appendChild(card);
    });

    document.getElementById("upgradeScreen").style.display = "flex";
}

function applyPerk(id) {
    perks[id] = true;
    recordSeen("p", id);
    if (id === "ally") spawnAllies();
    if (id === "session") {
        hp = Math.ceil(hp * 1.5);
        setRawMaxHp(Math.ceil(rawMaxHp * 1.5), false);
    }
    if (id === "party") partyCooldown = 8000;
}

function chooseBossReward(id) {
    if (gameOver || !pendingBossReward) return;
    if (pendingBossReward.brainFake) return; // 가짜 보상 화면: 선택 불가 (곧 갈라진다)
    if (pendingBossReward.fake) { regretChooseFake(id); return; }

    const info = pendingBossReward;
    if (id !== null) {
        if (ascOn(8)) ownedBossPerks().forEach(removePerk);   // 승천 8: 기존 보스 능력 제거
        applyPerk(id);
    }
    if (info.threat) {
        threats[info.threat.id] = true;
    }
    pendingBossReward = null;

    document.getElementById("upgradeScreen").style.display = "none";
    if (id === "script") {
        updateSkillDisplay();
        updateStatus();
        scriptStart(info.bossName);
        return;
    }
    finishBossReward();
}

function finishBossReward() {
    blessOnBossReward();
    updateSkillDisplay();
    updateStatus();
    snapLastBoss = takeSnap();

    // 보스 보상 중 쌓인 레벨업이 있으면 이어서 선택
    if (pendingLevelUps > 0) {
        showUpgradeScreen();
        return;
    }

    message.innerText = "보스 보상을 얻었습니다!";
    gameRunning = true;
    updateTimers();
    typing.focus();
}

function showUpgradeScreen() {

    if (pendingLevelUps <= 0) return;
    clearFog(); // 안개가 보상 화면을 가리지 않도록

    const container =
        document.getElementById("upgradeCards");

    container.innerHTML = "";

    document.getElementById("upgradeTitle").innerText = "LEVEL UP!";
    document.getElementById("upgradeDesc").innerText =
        "능력과 위험을 확인하고 선택하세요.";

    // 최대 단계에 도달한 능력은 제외
    let selectedAbilities =
        pickAbilityCards(choiceCount());

    // 같은 부류(태그)의 능력과 위협은 한 카드에 같이 등장하지 않는다
    let selectedRisks = shuffle(risks).slice();
    const sameKind = (a, r) => (a.tags || []).some(t => (r.tags || []).includes(t));
    const paired = [];
    for (const a of selectedAbilities) {
        const idx = selectedRisks.findIndex(r => !sameKind(a, r));
        paired.push(selectedRisks.splice(idx >= 0 ? idx : 0, 1)[0]);
    }
    selectedRisks = paired;

    const cardCount = Math.min(selectedAbilities.length, selectedRisks.length);

    for (let i = 0; i < cardCount; i++) {

        let ability = selectedAbilities[i];
        let risk = selectedRisks[i];

        let currentLevel =
            abilityLevels[ability.id];

        let card = document.createElement("div");

        card.className = "upgradeCard " + (ability.rarity ? "rar-" + ability.rarity : "rar-inf");

        card.innerHTML = `
            <div class="rar-tag">${ability.rarity ? RARITY[ability.rarity].name : "무한 능력"}</div>
            <h3>${ability.name}</h3>

            <div class="current-level">
                ${currentLevel === 0
                    ? "신규 능력"
                    : `현재 Lv.${currentLevel} → Lv.${currentLevel + 1}`}
            </div>

            <p class="benefit">
                ◆ 능력<br>
                ${ability.describe(currentLevel + 1)}
                ${ability.rarity === "common" ? "<br><span style='color:#ffd28a'>＋ 일반 등급: 공격력 +1</span>" : ""}
            </p>

            <div class="divider"></div>

            <p class="risk">
                ◆ 위험<br>
                ${risk.name}<br>
                ${risk.describe ? risk.describe(riskLevels[risk.id] + (perks.session ? 2 : 1)) : risk.description}
            </p>

            <div class="current-level">
                선택하기
            </div>
        `;

        card.addEventListener("click", function() {

            chooseUpgrade(ability.id, risk.id);
        });

        container.appendChild(card);
    }

    document.getElementById("upgradeScreen")
        .style.display = "flex";
}

// ====================================
// 능력 및 위험 적용
// ====================================

function chooseUpgrade(abilityId, riskId) {

    if (gameOver) return;

    abilityLevels[abilityId]++;
    recordSeen("a", abilityId);
    const picked = abilities.find(a => a.id === abilityId);
    if (picked && picked.rarity === "common") commonAtkBonus++; // 일반 등급 능력: 공격력 +1

    // 세션 :: 리스크: 이후 레벨업 위협은 2배로 적용
    const riskStep = perks.session ? 2 : 1;
    riskLevels[riskId] += riskStep;

    applyAbilityEffect(abilityId);

    // 최대 체력 감소
    if (riskId === "lifeCost") {
        setRawMaxHp(rawMaxHp - riskStep, false);
    }

    pendingLevelUps--;

    if (riskId === "dim") refreshAllWordOpacity();

    updateSkillDisplay();
    updateStatus();

    document.getElementById("upgradeScreen")
        .style.display = "none";

    if (pendingLevelUps > 0) {

        showUpgradeScreen();

        return;
    }

    // 새 스테이지 진입 중이었다면, 이어서 평시/고난 선택
    if (stageChoicePending) {
        showStageChoice();
        return;
    }

    message.innerText =
        "능력과 위험이 적용되었습니다!";

    gameRunning = true;

    updateTimers();

    typing.focus();
}

// ====================================
// 게임 종료
// ====================================

function endGame() {

    if (!hvForceDefeat && tryRewind()) return;
    const deathReason = getDeathReason();   // 보스 대사/사인은 보스 효과가 정리되기 전에 정한다

    gameRunning = false;
    gameOver = true;

    clearInterval(spawnTimer);
    clearInterval(animationTimer);
    clearTimeout(bossIntroTimeout);
    clearTimeout(eliteAlertTimeout);
    clearTimeout(typingLockTimeout);
    typing.disabled = true;
    silentCommanderState = null;
    bossIntroActive = false;
    pendingBossReward = null;
    regretCleanup();
    clearFog();
    clearTimeout(regretFakeTimer);
    regretFakeShown = null;
    partyClear();
    clearBossEffects();
    document.getElementById("bossIntroOverlay").style.display = "none";
    document.getElementById("eliteAlert").style.display = "none";

    typing.disabled = true;

    document.getElementById("upgradeScreen")
        .style.display = "none";

    message.innerText =
        "GAME OVER! 최종 점수: " + score;
    document.getElementById("goScore").innerText = "최종 점수: " + score;
    recordRunEnd(false);
    const gr = document.getElementById("goReason");
    gr.style.color = deathReason.color;
    gr.innerHTML = deathReason.segs
        ? "<em>" + deathReason.name + "</em>「 " + segmentsHtml(deathReason.segs, deathReason.color) + " 」"
        : deathReason.text;
    document.getElementById("gameOverOverlay").style.display = "flex";
}

// ====================================
// 재시작
// ====================================

function restartGame() {

    clearInterval(spawnTimer);
    clearInterval(animationTimer);
    clearTimeout(bossIntroTimeout);
    clearTimeout(eliteAlertTimeout);
    clearTimeout(typingLockTimeout);
    typingLockTimeout = null;
    silentCommanderState = null;
    bossIntroActive = false;
    bossWarningActive = false;
    bossAttackElapsed = 0;
    bossWarningElapsed = 0;

    clearBossEffects();

    fallingWords.forEach(word => {
        word.element.remove();
    });

    fallingWords = [];

    score = 0;

    hp = 5;
    maxHp = 5;
    rawMaxHp = 5;
    fatigueCount = 0; typoMs = 0; bleedClock = 0; blinkClock = 0; clearFog();
    bandageClock = 0; thiefClock = 0; revengePending = false;
    lightningCount = 0; breathCount = 0; breathShield = false;
    game.classList.remove("breathed");
    bossesDefeated = 0;
    bossQueue = [];
    twinCounter = 0;
    startAbilityReset();
    document.getElementById("clearOverlay").style.display = "none";
    usedBossNames = [];

    level = 1;
    xp = 0;

    stage = 1;
    stageReset();

    spawnedCount = 0;
    killedCount = 0;
    bossPending = false;
    elitePity = 0;

    bossActive = false;

    pendingLevelUps = 0;

    gameRunning = false;
    gameOver = false;

    abilityLevels = freshAbilityLevels();
    commonAtkBonus = 0;

    Object.keys(perks).forEach(k => { perks[k] = false; });
    resetPerkState();
    regretCleanup();
    clearTimeout(regretFakeTimer);
    partyClear();
    rewindUsed = false; snapBossStart = null; snapLastBoss = null;
    defeatedBossNames = [];
    threats = { doubleSpawn: false, brokenWord: false, eliteTrait: false };
    pendingBossReward = null;
    invulnMs = 0;
    lastStandElapsed = 0;
    document.getElementById("lastStandZone").style.display = "none";
    rewardXP = 0;
    defeatedBossWords = [];
    allies.forEach(a => a.element.remove());
    allies = [];
    game.classList.remove("invuln");

    riskLevels = freshRiskLevels();
    combo = 0;
    comboBroken = false;
    frenzyCount = 0;
    frenzyReady = false;
    absorbKills = 0;
    lastTypingLength = 0;
    typing.classList.remove("frenzy");

    typing.value = "";
    typing.disabled = false;

    document.getElementById("upgradeScreen")
        .style.display = "none";

    document.getElementById("bossAlert")
        .style.display = "none";
    document.getElementById("bossIntroOverlay")
        .style.display = "none";
    document.getElementById("eliteAlert")
        .style.display = "none";
    document.getElementById("gameOverOverlay").style.display = "none";

    updateStatus();
    updateSkillDisplay();

    message.innerText = "새로운 게임을 시작합니다!";

    startGame();
}
