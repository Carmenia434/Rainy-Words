// ====================================
// js/core/ascension.js — 승천 시스템 (게임 내내 적용되는 페널티, 대신 점수 증가)
// ====================================

// 이전 단계 승천을 1회 클리어해야 다음 단계 해금. 아직 한 번도 클리어하지 못했다면 승천은 보이지 않는다.
function maxUnlockedAsc() { return Math.max(0, Math.min(ASC_MAX, saveData.clearedAsc + 1)); }
function ascVisible() { return saveData.clearedAsc >= 0; }

let ascension = Math.max(0, Math.min(maxUnlockedAsc(), saveData.selectedAsc || 0));

function ascOn(n) { return ascension >= n; }

// 스테이지마다 (승천)%씩 곱연산으로 늘어나는 적 체력/공격력 배율
function ascStatMult() { return Math.pow(1 + ascension / 100, Math.max(0, stage - 1)); }
function ascScoreMult() { return 1 + ASC_SCORE_PER_LEVEL * ascension; }
function ascSpeedMult() { return ascOn(1) ? 1.05 : 1; }
function ascDt() { return 30 * ascSpeedMult(); }          // 보스 행동 시계 (행동 속도 +5%)
function ascWordDiff() { return (ascOn(4) ? 2 : 0) + (ascOn(9) ? 2 : 0); }
function bossClearCount() { return ascOn(7) ? BOSS_CLEAR_COUNT + 1 : BOSS_CLEAR_COUNT; }

// 게임 난이도: 처치한 단어 10개마다 1 상승 (스테이지와 무관)
function gameDifficulty() { return Math.floor(killedCount / 10) + 1; }

function ascDescriptionHtml(n) {
    if (n <= 0) return "승천 없음";
    let h = "<div class='ascLine'>" + ASC_COMMON.replace("(승천)", n) + "</div>";
    for (let i = 1; i <= n; i++) h += "<div class='ascLine" + (i === n ? " now" : "") + "'>" + ASCENSIONS[i] + "</div>";
    h += "<div class='ascLine'>점수 +" + Math.round(ASC_SCORE_PER_LEVEL * n * 100) + "%</div>";
    return h;
}

function updateAscUI() {
    document.querySelectorAll(".ascVal").forEach(e => { e.innerText = ascension; });
    document.querySelectorAll(".ascDesc").forEach(e => { e.innerHTML = ascDescriptionHtml(ascension); });
    document.querySelectorAll(".ascPick").forEach(e => { e.style.display = ascVisible() ? "" : "none"; });
    document.querySelectorAll(".bestScore").forEach(e => {
        e.innerText = saveData.bestScore > 0 ? "최고 점수: " + saveData.bestScore : "";
    });
}

function changeAscension(d) {
    ascension = Math.max(0, Math.min(maxUnlockedAsc(), ascension + d));
    saveData.selectedAsc = ascension;
    writeSave();
    updateAscUI();
    updateStatus();
}

// ---- 8승천: 보스 보상은 1개만 소유 ----
function ownedBossPerks() {
    const ids = new Set();
    Object.values(BOSS_REWARDS).forEach(list => list.forEach(r => ids.add(r.id)));
    return [...ids].filter(id => perks[id]);
}
function findReward(id) {
    for (const list of Object.values(BOSS_REWARDS)) { const r = list.find(x => x.id === id); if (r) return r; }
    return null;
}
function removePerk(id) {
    perks[id] = false;
    if (id === "ally") { allies.forEach(a => a.element.remove()); allies = []; }
    if (id === "session") { setRawMaxHp(Math.max(1, Math.round(rawMaxHp / 1.5)), false); }
    if (id === "party") partyClear();
}
