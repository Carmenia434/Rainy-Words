// ====================================
// js/test/testPanel.js — 테스트 패널 (공개 시 index.html에서 이 파일의 <script> 줄만 지우면 제거됨)
// ====================================

// 테스트 패널 마크업을 #message 앞에 삽입한다 (이 파일을 로드하지 않으면 패널이 나타나지 않는다)
document.getElementById("message").insertAdjacentHTML("beforebegin", `<div id="testPanel">
    <strong>🛠 테스트 패널</strong>
    <div class="testRow">
        <span>엘리트</span>
        <button onclick="testSpawnElite('ironArm')">철완</button>
        <button onclick="testSpawnElite('agile')">민첩</button>
        <button onclick="testSpawnElite('madness')">광기</button>
        <button onclick="testSpawnElite('balance')">균형</button>
    </div>
    <div class="testRow">
        <span>보스</span>
        <button onclick="testSpawnBoss('침묵의 지휘관')">침묵의 지휘관</button>
        <button onclick="testSpawnBoss('침몰한 결핍의 파도')">침몰한 결핍의 파도</button>
        <button onclick="testSpawnBoss('후회와 비명의 사랑')">후회와 비명의 사랑</button>
        <button onclick="testSpawnBoss('전뇌적 유희의 사역')">전뇌적 유희의 사역</button>
        <button onclick="testSpawnBrainPhase2()">전뇌 2페이즈</button>
        <button onclick="testSpawnBoss('타오르는 재앙의 씨앗')">타오르는 재앙의 씨앗</button>
        <button onclick="testSpawnBoss('불가능의 사고와 실현')">불가능의 사고와 실현</button>
    </div>
    <div class="testRow">
        <span>단어</span>
        <button onclick="testSpawnWords(1)">일반 단어 +1</button>
        <button onclick="testSpawnWords(5)">+5</button>
        <button onclick="testSpawnWords(10)">+10</button>
        <button onclick="testClearWords()">단어 모두 제거</button>
        <button id="spawnBtn" onclick="toggleTestSpawn()">자동 생성: ON</button>
    </div>
    <div class="testRow">
        <span>상태</span>
        <button onclick="testHeal()">체력 최대 회복</button>
        <button onclick="testKillBoss()">보스 즉시 처치</button>
        <button onclick="testToggleThreat('doubleSpawn')">위협: 쌍둥이 습격</button>
        <button onclick="testToggleThreat('brokenWord')">위협: 괴이 왜곡</button>
    </div>
    <div class="testRow">
        <span>보상</span>
        <select id="testPerkSel"></select>
        <button onclick="testGrantPerk()">보스 보상 부여</button>
    </div>
    <div class="testRow">
        <span>능력</span>
        <select id="testAbilitySel"></select>
        <button onclick="testGrantAbility()">능력 Lv+1</button>
        <select id="testRiskSel"></select>
        <button onclick="testGrantRisk()">위협 Lv+1</button>
    </div>
    <div class="testRow">
        <span>밸런스</span>
        <button onclick="testBalanceShow()">기록 보기</button>
        <button onclick="testBalanceCopy()">CSV 복사</button>
        <button onclick="testBalanceClear()">기록 초기화</button>
    </div>
    <pre id="balanceOut" style="display:none;text-align:left;white-space:pre-wrap;font-size:11px;margin:6px 0 0"></pre>
    <div class="testRow">
        <span>기타</span>
        <button onclick="testAddBossKill()">보스 처치 수 +1</button>
        <button id="godBtn" onclick="toggleGodMode()">무적: OFF</button>
        <button onclick="testLevelUp()">레벨 업</button>
        <button id="atkBtn" onclick="toggleTestAttack()">공격력 9999: OFF</button>
    </div>
</div>
`);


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

function testSpawnBrainPhase2() {
    if (!gameRunning || bossActive || gameOver) {
        message.innerText = "[테스트] 게임 진행 중(보스전 제외)에만 소환할 수 있습니다.";
        return;
    }
    createBoss(BRAIN_NAME1, { phase: 2 });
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
    balanceDiscard(); // 즉시 처치는 밸런스 기록에서 제외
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

// ====================================
// 밸런스 기록 보기 / 복사 / 초기화 (js/core/balance.js)
// ====================================

function testBalanceShow() {
    const out = document.getElementById("balanceOut");
    if (out.style.display !== "none") { out.style.display = "none"; return; }
    const last = balanceLog.slice(-8).map(r =>
        r.boss + " " + r.result + " " + r.sec + "초 받은 피해 " + r.taken + " (" + r.hits + "회)" +
        (r.result === "패" ? " 보스 잔여 " + r.bossHpLeftPct + "%" : "") + (r.cheat ? " [치트]" : ""));
    out.innerText = "[요약]\n" + (balanceSummary().join("\n") || "기록 없음") +
        "\n\n[최근 " + last.length + "판]\n" + last.join("\n");
    out.style.display = "block";
}

function testBalanceCopy() {
    const csv = balanceCsv();
    const done = () => { message.innerText = "[테스트] 밸런스 기록 " + balanceLog.length + "판을 CSV로 복사했습니다."; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(csv).then(done, () => { console.log(csv); message.innerText = "[테스트] 복사 실패: 콘솔(F12)에 출력했습니다."; });
    else { console.log(csv); message.innerText = "[테스트] 복사 불가: 콘솔(F12)에 출력했습니다."; }
}

function testBalanceClear() {
    balanceLog = [];
    balanceSave();
    document.getElementById("balanceOut").style.display = "none";
    message.innerText = "[테스트] 밸런스 기록을 초기화했습니다.";
}
