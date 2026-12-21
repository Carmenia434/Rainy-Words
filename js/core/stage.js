// ====================================
// js/core/stage.js — 스테이지 고난(평시/고난 선택), 고난 대가와 보상
// ====================================

const STAGE_WORDS = 50;       // 이 수만큼 단어가 등장할 때마다 1스테이지
let stageMode = null;         // 이번 스테이지의 고난 id (null = 평시)
let stageChoicePending = false;
let bloodDouble = false;      // 혈공 보상: 쌓인 레벨업을 2회씩
const hardshipCount = { ice: 0, stim: 0, feast: 0, blood: 0, fog: 0 }; // 보상으로 얻은 횟수

function stageReset() {
    stageMode = null; stageChoicePending = false; bloodDouble = false;
    Object.keys(hardshipCount).forEach(k => { hardshipCount[k] = 0; });
    updateStageFx();
}

// 대가는 보스전 동안 적용되지 않는다
function hardshipOn(id) { return stageMode === id && !bossActive; }

// --- 보상 배율 ---
function hardshipAtkMult() { return Math.pow(1.5, hardshipCount.stim) * Math.pow(1.25, hardshipCount.feast); }
function hardshipHpMult() { return Math.pow(1.5, hardshipCount.feast); }
function hardshipSpeedMult() { return Math.pow(0.7, hardshipCount.ice); }
function hardshipFogXpMult() { return 1 + 0.5 * hardshipCount.fog; }

// 스테이지가 끝날 때: 지난 스테이지 고난의 보상을 받는다
function grantHardshipReward(id) {
    if (!id) return;
    hardshipCount[id]++;
    recordHardship(id, true);
    const h = HARDSHIPS.find(x => x.id === id);
    if (id === "feast") setRawMaxHp(rawMaxHp);
    if (id === "blood") { bloodDouble = true; addXP(0); bloodDouble = false; }
    message.innerText = "고난 '" + h.name + "' 극복! " + h.after;
}

// 새 스테이지 진입: 게임을 멈추고 평시/고난을 고른다. true면 멈췄다는 뜻
function stageTransition(prevMode) {
    stageMode = null;
    grantHardshipReward(prevMode);
    if (bossPending || bossActive || stage < 2) return false;
    gameRunning = false;
    clearInterval(spawnTimer);
    clearInterval(animationTimer);
    typing.blur();
    stageChoicePending = true;
    if (pendingLevelUps > 0) showUpgradeScreen();   // 혈공으로 쌓인 레벨업 먼저
    else showStageChoice();
    return true;
}

function showStageChoice() {
    stageChoicePending = true;
    clearFog();
    const container = document.getElementById("upgradeCards");
    container.innerHTML = "";
    document.getElementById("upgradeTitle").innerText = "STAGE " + stage;
    document.getElementById("upgradeDesc").innerText = "이번 스테이지를 어떻게 진행할까요?";
    const make = (cls, tag, title, bodyHtml, onPick) => {
        const card = document.createElement("div");
        card.className = "upgradeCard " + cls;
        card.innerHTML = `<div class="rar-tag">${tag}</div><h3>${title}</h3>${bodyHtml}`;
        card.addEventListener("click", onPick);
        container.appendChild(card);
    };
    if (!(ascOn(6) && stage >= 4)) {   // 승천 6: 4스테이지부터 평시 선택 불가
        make("rar-common", "평시", "평시", "<p class='benefit'>변화 없이 이번 스테이지를 진행합니다.</p>", () => chooseStage(null));
    }
    shuffle(HARDSHIPS.slice()).slice(0, ascOn(6) && stage >= 4 ? 4 : 3).forEach(h => {
        const n = hardshipCount[h.id];
        make("rar-hardship", h.cat, h.name + (n > 0 ? " (보상 x" + n + ")" : ""),
            `<p class="risk">◆ 이번 스테이지<br>${h.now}</p><div class="divider"></div>
             <p class="benefit">◆ 극복 후 (게임 종료까지)<br>${h.after}</p>`,
            () => chooseStage(h.id));
    });
    document.getElementById("upgradeScreen").style.display = "flex";
}

function chooseStage(id) {
    if (!stageChoicePending) return;
    stageChoicePending = false;
    stageMode = id;
    if (id) recordHardship(id, false);
    document.getElementById("upgradeScreen").style.display = "none";
    const h = HARDSHIPS.find(x => x.id === id);
    message.innerText = h ? "고난 '" + h.name + "' 시작! " + h.now : "평시로 진행합니다.";
    gameRunning = true;
    updateStageFx();
    updateSkillDisplay();
    updateTimers();
    typing.focus();
}

// 안개 고난: 화면 상단 33%를 가린다
function updateStageFx() {
    const f = document.getElementById("stageFog");
    if (f) f.style.display = hardshipOn("fog") ? "block" : "none";
}
