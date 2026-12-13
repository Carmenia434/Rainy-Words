// ====================================
// js/core/save.js — 이 기기(브라우저 localStorage)에 진행 정보를 저장
// 저장 항목: 클리어한 최고 승천 단계, 선택한 승천, 클리어 횟수, 최고 점수
// ====================================

const SAVE_KEY = "typingSurvivor.save.v1";
let saveData = { clearedAsc: -1, selectedAsc: 0, clears: 0, bestScore: 0 };

function loadSave() {
    try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (raw) Object.assign(saveData, JSON.parse(raw));
    } catch (e) {}
}

function writeSave() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(saveData)); } catch (e) {}
}

loadSave();

// 게임 종료(클리어/사망) 시 기록
function recordRunEnd(cleared) {
    if (score > saveData.bestScore) saveData.bestScore = score;
    if (cleared) {
        saveData.clears++;
        if (ascension > saveData.clearedAsc) saveData.clearedAsc = ascension;
    }
    writeSave();
    updateAscUI();
}
