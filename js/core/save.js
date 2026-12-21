// ====================================
// js/core/save.js — 이 기기(브라우저 localStorage)에 진행 정보를 저장
// 저장 항목: 클리어한 최고 승천, 선택한 승천, 클리어 횟수, 최고 점수, 정보 목록(획득 능력/만난 보스), 환경설정
// 같은 브라우저에서만 유지된다. 다른 기기/브라우저로는 '데이터 이관'으로 옮긴다.
// ====================================

const SAVE_KEY = "typingSurvivor.save.v1";
const DEFAULT_SETTINGS = { shake: true, flash: true, combo: true, dialogSpeed: "normal" };
let saveData = {
    clearedAsc: -1, selectedAsc: 0, clears: 0, bestScore: 0,
    seen: { a: {}, s: {}, p: {}, b: {}, h: {} },   // a: 능력, s: 시작 능력, p: 보스 보상, b: 보스 {이름: {faced, defeated, asc:{승천:{faced,defeated}}}}, h: 고난 {id: {taken, cleared}}
    settings: Object.assign({}, DEFAULT_SETTINGS)
};

function loadSave() {
    try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (!raw) return;
        const d = JSON.parse(raw);
        ["clearedAsc", "selectedAsc", "clears", "bestScore"].forEach(k => { if (typeof d[k] === "number") saveData[k] = d[k]; });
        if (d.seen) ["a", "s", "p", "b", "h"].forEach(k => { if (d.seen[k]) saveData.seen[k] = d.seen[k]; });
        if (d.settings) Object.assign(saveData.settings, d.settings);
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

// ---- 정보 목록 기록 ----
function recordSeen(kind, id) {
    if (saveData.seen[kind][id]) return;
    saveData.seen[kind][id] = true;
    writeSave();
}
function recordBoss(name, defeated) {
    const b = saveData.seen.b[name] || (saveData.seen.b[name] = { faced: 0, defeated: 0 });
    const a = (b.asc || (b.asc = {}))[ascension] || (b.asc[ascension] = { faced: 0, defeated: 0 });   // 승천별 기록
    if (defeated) { b.defeated++; a.defeated++; } else { b.faced++; a.faced++; }
    writeSave();
}
function recordHardship(id, cleared) {
    const h = saveData.seen.h[id] || (saveData.seen.h[id] = { taken: 0, cleared: 0 });
    if (cleared) h.cleared++; else h.taken++;
    writeSave();
}

// ---- 데이터 이관 ----
// 형식: TSAVE1.<base64(JSON)>.<체크값>
function saveChecksum(str) {
    let h = 5381;
    for (let i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0;
    return h.toString(36);
}

function exportSaveText() {
    const payload = {
        v: 1,
        clearedAsc: saveData.clearedAsc, selectedAsc: saveData.selectedAsc,
        clears: saveData.clears, bestScore: saveData.bestScore, seen: saveData.seen
    };
    const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
    return "TSAVE1." + b64 + "." + saveChecksum(b64);
}

// 성공 시 {ok:true}, 실패 시 {ok:false, error}
function importSaveText(text) {
    try {
        const parts = String(text).trim().split(".");
        if (parts.length !== 3 || parts[0] !== "TSAVE1") return { ok: false, error: "올바른 저장 텍스트가 아닙니다." };
        if (saveChecksum(parts[1]) !== parts[2]) return { ok: false, error: "텍스트가 손상되었거나 일부가 빠졌습니다." };
        const d = JSON.parse(decodeURIComponent(escape(atob(parts[1]))));
        if (d.v !== 1) return { ok: false, error: "지원하지 않는 버전입니다." };
        // 최신화: 더 진행된 쪽을 남긴다 (덮어쓰기가 아니라 병합)
        ["clearedAsc", "clears", "bestScore"].forEach(k => { if (typeof d[k] === "number") saveData[k] = Math.max(saveData[k], d[k]); });
        ["a", "s", "p"].forEach(k => Object.assign(saveData.seen[k], (d.seen && d.seen[k]) || {}));
        const sb = (d.seen && d.seen.b) || {};
        Object.keys(sb).forEach(n => {
            const cur = saveData.seen.b[n] || (saveData.seen.b[n] = { faced: 0, defeated: 0 });
            cur.faced = Math.max(cur.faced, sb[n].faced || 0);
            cur.defeated = Math.max(cur.defeated, sb[n].defeated || 0);
            Object.keys(sb[n].asc || {}).forEach(k => {
                const ca = (cur.asc || (cur.asc = {}))[k] || (cur.asc[k] = { faced: 0, defeated: 0 });
                ca.faced = Math.max(ca.faced, sb[n].asc[k].faced || 0);
                ca.defeated = Math.max(ca.defeated, sb[n].asc[k].defeated || 0);
            });
        });
        const sh = (d.seen && d.seen.h) || {};
        Object.keys(sh).forEach(id => {
            const cur = saveData.seen.h[id] || (saveData.seen.h[id] = { taken: 0, cleared: 0 });
            cur.taken = Math.max(cur.taken, sh[id].taken || 0);
            cur.cleared = Math.max(cur.cleared, sh[id].cleared || 0);
        });
        ascension = Math.min(ascension, maxUnlockedAsc());
        writeSave();
        updateAscUI();
        return { ok: true };
    } catch (e) {
        return { ok: false, error: "불러오기에 실패했습니다." };
    }
}
