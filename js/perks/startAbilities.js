// ====================================
// js/perks/startAbilities.js — 시작 능력(태초) 효과와 선택 화면
// ====================================

let startAbility = null;     // 고른 시작 능력 id
let startAtkBonus = 0;       // 공격력 기본값에 더해지는 값
let startXpBonus = 0;        // 경험치 획득량 증가 비율 (0.15 = +15%)
let startShield = 0;         // 피해를 막아주는 남은 횟수
let startPickActive = false; // 시작 능력 선택 화면이 떠 있는 동안

function startAbilityReset() {
    startAbility = null; startAtkBonus = 0; startXpBonus = 0; startShield = 0; startPickActive = false;
}

function startXpMult() { return 1 + startXpBonus; }

// 사생결단: 잃은 체력 비율에 비례해 최대 x1.3
function startDeathDefyMult() {
    if (startAbility !== "deathDefy") return 1;
    return 1 + 0.3 * Math.min(1, Math.max(0, 1 - hp / maxHp));
}

// 유일한 의지: 피해 한 번을 막는다. 막았으면 true
function startShieldBlock() {
    if (startShield <= 0) return false;
    startShield--;
    showDamagePopup("🛡 보호막 (" + startShield + ")", "block");
    return true;
}

// 다면기: 공격이 적중하면 무작위 다른 단어에 공격력만큼(최대 10) 피해
function startMultiHit(target, attack) {
    if (startAbility !== "multiface") return;
    const list = fallingWords.filter(w => w !== target && w.element.style.display !== "none" && canTakeDamage(w, false));
    if (list.length === 0) return;
    dealExtraDamage(list[Math.floor(Math.random() * list.length)], Math.min(10, attack));
}

function applyStartAbility(id) {
    startAbility = id;
    recordSeen("s", id);
    switch (id) {
        case "madShard": startAtkBonus += 2; setRawMaxHp(rawMaxHp + 2); break;
        case "memory":
            level++;
            setRawMaxHp(rawMaxHp + LEVEL_HP_GAIN);
            startXpBonus += 0.15;
            break;
        case "onlyWill": startShield = 3; setRawMaxHp(rawMaxHp + 3); break;
        case "multiface": startAtkBonus -= 1; break;
        case "deathDefy": startAtkBonus += 1; break;
        case "balanced": startAtkBonus += 1; setRawMaxHp(rawMaxHp + 1); startXpBonus += 0.10; break;
    }
    hp = Math.min(hp, maxHp);
}

// 시작 능력 선택 화면 (게임 시작 직후, 단어가 떨어지기 전)
function showStartPick() {
    startPickActive = true;
    clearFog();
    const container = document.getElementById("upgradeCards");
    container.innerHTML = "";
    document.getElementById("upgradeTitle").innerText = "시작 능력";
    document.getElementById("upgradeDesc").innerText = "이번 여정을 함께할 능력 1개를 고르세요.";
    shuffle(START_ABILITIES.slice()).slice(0, 3).forEach(a => {
        const card = document.createElement("div");
        card.className = "upgradeCard rar-origin";
        card.innerHTML = `
            <div class="rar-tag">태초</div>
            <h3>${a.name}</h3>
            <p class="benefit">◆ 능력<br>${a.description}</p>
        `;
        card.addEventListener("click", () => chooseStartAbility(a.id));
        container.appendChild(card);
    });
    document.getElementById("upgradeScreen").style.display = "flex";
}

function chooseStartAbility(id) {
    if (!startPickActive) return;
    startPickActive = false;
    applyStartAbility(id);
    document.getElementById("upgradeScreen").style.display = "none";
    updateSkillDisplay();
    updateStatus();
    if (id === "memory") {
        // 기억 속 유산: 올라간 레벨만큼 레벨업 보상을 1회 선택
        pendingLevelUps++;
        showUpgradeScreen();
        return;
    }
    startGame(true);
}
