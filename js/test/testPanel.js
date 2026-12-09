// ====================================
// js/test/testPanel.js — 테스트 패널 (공개 시 index.html에서 이 파일의 <script> 줄만 지우면 제거됨)
// ====================================

// 테스트 패널 마크업을 #message 앞에 삽입한다 (이 파일을 로드하지 않으면 패널이 나타나지 않는다)
document.getElementById("message").insertAdjacentHTML("beforebegin", "<div id=\"testPanel\">\n    <strong>\ud83d\udee0 \ud14c\uc2a4\ud2b8 \ud328\ub110</strong>\n    <div class=\"testRow\">\n        <span>\uc5d8\ub9ac\ud2b8</span>\n        <button onclick=\"testSpawnElite('ironArm')\">\ucca0\uc644</button>\n        <button onclick=\"testSpawnElite('agile')\">\ubbfc\ucca9</button>\n        <button onclick=\"testSpawnElite('madness')\">\uad11\uae30</button>\n        <button onclick=\"testSpawnElite('balance')\">\uade0\ud615</button>\n    </div>\n    <div class=\"testRow\">\n        <span>\ubcf4\uc2a4</span>\n        <button onclick=\"testSpawnBoss('\uce68\ubb35\uc758 \uc9c0\ud718\uad00')\">\uce68\ubb35\uc758 \uc9c0\ud718\uad00</button>\n        <button onclick=\"testSpawnBoss('\uce68\ubab0\ud55c \uacb0\ud54d\uc758 \ud30c\ub3c4')\">\uce68\ubab0\ud55c \uacb0\ud54d\uc758 \ud30c\ub3c4</button>\n        <button onclick=\"testSpawnBoss('\ud6c4\ud68c\uc640 \ube44\uba85\uc758 \uc0ac\ub791')\">\ud6c4\ud68c\uc640 \ube44\uba85\uc758 \uc0ac\ub791</button>\n        <button onclick=\"testSpawnBoss('\uc804\ub1cc\uc758 \uc9c0\ubc30\uc790')\">\uc804\ub1cc\uc758 \uc9c0\ubc30\uc790</button>\n        <button onclick=\"testSpawnBoss('\ud0c0\uc624\ub974\ub294 \uc7ac\uc559\uc758 \uc528\uc557')\">\ud0c0\uc624\ub974\ub294 \uc7ac\uc559\uc758 \uc528\uc557</button>\n        <button onclick=\"testSpawnBoss('\ubd88\uac00\ub2a5\uc758 \uc0ac\uace0\uc640 \uc2e4\ud604')\">\ubd88\uac00\ub2a5\uc758 \uc0ac\uace0\uc640 \uc2e4\ud604</button>\n    </div>\n    <div class=\"testRow\">\n        <span>\ub2e8\uc5b4</span>\n        <button onclick=\"testSpawnWords(1)\">\uc77c\ubc18 \ub2e8\uc5b4 +1</button>\n        <button onclick=\"testSpawnWords(5)\">+5</button>\n        <button onclick=\"testSpawnWords(10)\">+10</button>\n        <button onclick=\"testClearWords()\">\ub2e8\uc5b4 \ubaa8\ub450 \uc81c\uac70</button>\n        <button id=\"spawnBtn\" onclick=\"toggleTestSpawn()\">\uc790\ub3d9 \uc0dd\uc131: ON</button>\n    </div>\n    <div class=\"testRow\">\n        <span>\uc0c1\ud0dc</span>\n        <button onclick=\"testHeal()\">\uccb4\ub825 \ucd5c\ub300 \ud68c\ubcf5</button>\n        <button onclick=\"testKillBoss()\">\ubcf4\uc2a4 \uc989\uc2dc \ucc98\uce58</button>\n        <button onclick=\"testToggleThreat('doubleSpawn')\">\uc704\ud611: \uc30d\ub465\uc774 \uc2b5\uaca9</button>\n        <button onclick=\"testToggleThreat('brokenWord')\">\uc704\ud611: \uad34\uc774 \uc65c\uace1</button>\n    </div>\n    <div class=\"testRow\">\n        <span>\ubcf4\uc0c1</span>\n        <select id=\"testPerkSel\"></select>\n        <button onclick=\"testGrantPerk()\">\ubcf4\uc2a4 \ubcf4\uc0c1 \ubd80\uc5ec</button>\n    </div>\n    <div class=\"testRow\">\n        <span>\ub2a5\ub825</span>\n        <select id=\"testAbilitySel\"></select>\n        <button onclick=\"testGrantAbility()\">\ub2a5\ub825 Lv+1</button>\n        <select id=\"testRiskSel\"></select>\n        <button onclick=\"testGrantRisk()\">\uc704\ud611 Lv+1</button>\n    </div>\n    <div class=\"testRow\">\n        <span>\uae30\ud0c0</span>\n        <button onclick=\"testAddBossKill()\">\ubcf4\uc2a4 \ucc98\uce58 \uc218 +1</button>\n        <button id=\"godBtn\" onclick=\"toggleGodMode()\">\ubb34\uc801: OFF</button>\n        <button onclick=\"testLevelUp()\">\ub808\ubca8 \uc5c5</button>\n        <button id=\"atkBtn\" onclick=\"toggleTestAttack()\">\uacf5\uaca9\ub825 9999: OFF</button>\n    </div>\n</div>\n");


function toggleGodMode() {
    testGodMode = !testGodMode;
    document.getElementById("godBtn").innerText = "무적: " + (testGodMode ? "ON" : "OFF");
    message.innerText = "[테스트] 무적 " + (testGodMode ? "켜짐" : "꺼짐");
}

// ====================================
// 테스트용 소환 (개발/시연 전용)
// ====================================

function testSpawnElite(gimmick) {
    if (!gameRunning || bossActive || gameOver) {
        message.innerText = "[테스트] 게임 진행 중(보스전 제외)에만 소환할 수 있습니다.";
        return;
    }
    createElite(gimmick);
    updateStatus();
    typing.focus();
}

function testSpawnBoss(name) {
    if (!gameRunning || bossActive || gameOver) {
        message.innerText = "[테스트] 게임 진행 중(보스전 제외)에만 소환할 수 있습니다.";
        return;
    }
    createBoss(name);
}

function toggleTestAttack() {
    testAttack9999 = !testAttack9999;
    document.getElementById("atkBtn").innerText =
        "공격력 9999: " + (testAttack9999 ? "ON" : "OFF");
    message.innerText = "[테스트] 공격력 9999 " + (testAttack9999 ? "켜짐" : "꺼짐");
    updateStatus();
}

function testSpawnWords(n) {
    if (!gameRunning || bossActive || gameOver) {
        message.innerText = "[테스트] 게임 진행 중(보스전 제외)에만 단어를 소환할 수 있습니다.";
        return;
    }
    for (let i = 0; i < n; i++) spawnOneWord();
    updateSkillDisplay();
    updateStatus();
    typing.focus();
}

function testClearWords() {
    if (!gameRunning || bossActive || gameOver) {
        message.innerText = "[테스트] 게임 진행 중(보스전 제외)에만 사용할 수 있습니다.";
        return;
    }
    for (let i = fallingWords.length - 1; i >= 0; i--) {
        if (fallingWords[i].type !== "boss") removeWord(i);
    }
    message.innerText = "[테스트] 화면의 단어를 모두 제거했습니다.";
    updateStatus();
}

function toggleTestSpawn() {
    testNoSpawn = !testNoSpawn;
    document.getElementById("spawnBtn").innerText =
        "자동 생성: " + (testNoSpawn ? "OFF" : "ON");
    message.innerText = "[테스트] 단어 자동 생성 " + (testNoSpawn ? "정지" : "재개");
}

function testHeal() {
    if (gameOver) return;
    hp = maxHp;
    message.innerText = "[테스트] 체력을 최대로 회복했습니다.";
    updateStatus();
}

function testKillBoss() {
    if (!bossActive || bossIntroActive || gameOver) {
        message.innerText = "[테스트] 보스전 중에만 사용할 수 있습니다.";
        return;
    }
    // 지휘관은 부하가 있으면 피해를 받지 않으므로 먼저 정리한다
    for (let i = fallingWords.length - 1; i >= 0; i--) {
        if (fallingWords[i].isCommanderMinion) removeWord(i);
    }
    for (let n = 0; n < 4; n++) {
        const idx = fallingWords.findIndex(w => w.type === "boss");
        if (idx < 0) break;
        const boss = fallingWords[idx];
        if (boss.specialBoss === "impossible" && !boss.bs.formless) {
            boss.bs.forms.forEach(f => { f.banned = true; });
            boss.bs.formless = true;
            applyImpossibleVisual(boss);
        }
        boss.reflecting = false;
        boss.protectedBy = null;
        if (boss.specialBoss === "wave") { if (boss.bs.special) { waveEndSpecial(boss); } boss.bs.p50done = true; boss.bs.pending50 = false; boss.bs.barrier = 0; boss.bs.charm = false; boss.bs.noAtk = 0; waveSyncBarrier(boss); }
        registerResult(damageWord(idx, 1e9, false));
    }
    flushRewards();
    message.innerText = "[테스트] 보스를 즉시 처치했습니다.";
}

function testToggleThreat(id) {
    threats[id] = !threats[id];
    message.innerText = "[테스트] 위협 '" + id + "' " + (threats[id] ? "켜짐" : "꺼짐");
    updateSkillDisplay();
}

function testGrantPerk() {
    if (gameOver) return;
    const id = document.getElementById("testPerkSel").value;
    if (perks[id]) {
        message.innerText = "[테스트] 이미 보유한 보상입니다.";
        return;
    }
    perks[id] = true;
    if (id === "ally") spawnAllies();
    if (id === "session") {
        hp = Math.ceil(hp * 1.5);
        setRawMaxHp(Math.ceil(rawMaxHp * 1.5), false);
    }
    message.innerText = "[테스트] 보스 보상 부여: " + id;
    updateSkillDisplay();
    updateStatus();
}

function testGrantAbility() {
    if (gameOver) return;
    const a = abilities.concat(INFINITE_ABILITIES).find(x => x.id === document.getElementById("testAbilitySel").value);
    if (!a || abilityLevels[a.id] >= a.max) {
        message.innerText = "[테스트] 이미 최대 단계입니다.";
        return;
    }
    abilityLevels[a.id]++;
    applyAbilityEffect(a.id);
    message.innerText = "[테스트] 능력 '" + a.name + "' Lv." + abilityLevels[a.id];
    updateSkillDisplay();
    updateStatus();
}

function testGrantRisk() {
    if (gameOver) return;
    const id = document.getElementById("testRiskSel").value;
    const r = risks.find(x => x.id === id);
    riskLevels[id] += perks.session ? 2 : 1;
    if (id === "lifeCost") {
        setRawMaxHp(rawMaxHp - (perks.session ? 2 : 1), false);
    }
    if (id === "dim") refreshAllWordOpacity();
    message.innerText = "[테스트] 위협 '" + r.name + "' Lv." + riskLevels[id];
    updateSkillDisplay();
    updateStatus();
}

(function fillTestSelects() {
    const perkSel = document.getElementById("testPerkSel");
    Object.keys(BOSS_REWARDS).forEach(boss => {
        const g = document.createElement("optgroup");
        g.label = boss;
        BOSS_REWARDS[boss].forEach(r => {
            const o = document.createElement("option");
            o.value = r.id;
            o.innerText = r.name;
            g.appendChild(o);
        });
        perkSel.appendChild(g);
    });
    abilities.concat(INFINITE_ABILITIES).forEach(a => {
        const o = document.createElement("option");
        o.value = a.id; o.innerText = a.name;
        document.getElementById("testAbilitySel").appendChild(o);
    });
    risks.forEach(r => {
        const o = document.createElement("option");
        o.value = r.id; o.innerText = r.name;
        document.getElementById("testRiskSel").appendChild(o);
    });
})();

function testLevelUp() {
    if (!gameRunning || gameOver || bossIntroActive) {
        message.innerText = "[테스트] 게임 진행 중에만 레벨 업을 할 수 있습니다.";
        return;
    }
    addXP(getRequiredXP() - xp);
    message.innerText = "[테스트] 레벨 업!";
}

function testAddBossKill() {
    bossesDefeated++;
    message.innerText = "[테스트] 보스 처치 수 " + bossesDefeated +
        " → 단어 난이도 목표 " +
        Math.min(34, 5 + bossesDefeated * WORD_DIFFICULTY_PER_BOSS);
    updateStatus();
}
