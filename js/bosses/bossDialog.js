// ====================================
// js/bosses/bossDialog.js — 보스 대사 연출 (한 글자씩 말하듯 표시)
// ====================================

let fastDialogs = false;          // 테스트용: true면 대기 없이 바로 진행
const DIALOG_SPEEDS = { slow: 75, normal: 45, fast: 22, instant: 0 };   // 한 글자당 표시 간격(ms)
const DIALOG_HOLD_MS = 2000;      // 대사가 끝난 뒤 대기

function dialogColor(name) { return (BOSS_LINES[name] && BOSS_LINES[name].color) || "#ff6666"; }

function segmentsHtml(segs, color) {
    return segs.map(s => `<span style="color:${s[1] || color}">${s[0]}</span>`).join("");
}

// 한 글자씩 표시한 뒤 hold ms 뒤에 done 호출. 중간 취소는 clearTimeout(bossIntroTimeout)
function typeDialog(el, segs, color, hold, done) {
    el.innerHTML = "";
    const chars = [];
    segs.forEach(s => Array.from(s[0]).forEach(ch => chars.push([ch, s[1] || color])));
    if (fastDialogs) { el.innerHTML = segmentsHtml(segs, color); done(); return; }
    const ms = DIALOG_SPEEDS[saveData.settings.dialogSpeed];
    if (ms === 0) { el.innerHTML = segmentsHtml(segs, color); bossIntroTimeout = setTimeout(done, hold); return; }
    let i = 0;
    const step = () => {
        if (i >= chars.length) { bossIntroTimeout = setTimeout(done, hold); return; }
        const sp = document.createElement("span");
        sp.style.color = chars[i][1];
        sp.textContent = chars[i][0];
        el.appendChild(sp);
        i++;
        bossIntroTimeout = setTimeout(step, ms === undefined ? 45 : ms);
    };
    step();
}

// 오버레이에 보스 대사를 보여준다 (title: 상단 문구)
function showBossDialog(title, name, segs, color, done) {
    const ov = document.getElementById("bossIntroOverlay");
    document.getElementById("bossIntroTitle").innerText = title;
    document.getElementById("bossIntroName").innerText = name;
    ov.style.color = color;
    ov.style.display = "flex";
    clearTimeout(bossIntroTimeout);
    typeDialog(document.getElementById("bossIntroLine"), segs, color, DIALOG_HOLD_MS, done);
}

// 보스 격파 직후: 대사를 보여준 뒤 보상 단계로
function showBossOutro(boss, cont) {
    const L = BOSS_LINES[boss.bossName];
    if (!L) { cont(); return; }
    gameRunning = false;
    clearInterval(spawnTimer);
    clearInterval(animationTimer);
    typing.blur();
    bossIntroActive = true;
    showBossDialog("✦ 보스 격파 ✦", boss.displayName || boss.bossName, L.win, L.color, () => {
        document.getElementById("bossIntroOverlay").style.display = "none";
        bossIntroActive = false;
        if (gameOver) return;
        cont();
    });
}

// 패배 사유: { name, color, segs } 또는 { text, color }
function getDeathReason() {
    const boss = fallingWords.find(w => w.type === "boss");
    if (boss && BOSS_LINES[boss.bossName]) {
        const L = BOSS_LINES[boss.bossName];
        let segs = L.lose;
        if (boss.bossName === "불가능의 사고와 실현" && boss.bs) {
            const st = boss.bs;
            const key = st.formless ? "body" : st.forms[st.current].id;
            segs = L.loseBy[key] || L.loseBy.body;
        }
        return { name: boss.displayName || boss.bossName, color: L.color, segs };
    }
    return { text: "사인: " + (deathCause || "알 수 없는 원인"), color: "#ff8a8a" };
}

let deathCause = "";
function describeKiller(word) {
    if (!word) return "";
    const kind = word.type === "elite" ? "엘리트 단어" : "일반 단어";
    return kind + " 「" + word.text + "」에게 당했습니다";
}
