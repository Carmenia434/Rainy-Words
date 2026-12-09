// ====================================
// js/core/balance.js — 보스전 밸런스 측정 기록 (보스별 소요 시간, 받은 피해, 승/패)
// ====================================
// 기록은 브라우저 localStorage에 저장된다. 테스트 패널의 '밸런스' 줄에서 보기/복사/초기화.

let balanceLog = [];
let balanceCur = null;
try { balanceLog = JSON.parse(localStorage.getItem("balanceLog") || "[]"); } catch (e) { balanceLog = []; }

function balanceSave() {
    try { localStorage.setItem("balanceLog", JSON.stringify(balanceLog.slice(-300))); } catch (e) {}
}

function balanceStart(boss, name, opts) {
    // 전뇌 2페이즈는 1페이즈와 한 판으로 친다
    if (opts && opts.phase === 2 && balanceCur) { balanceCur.phases = 2; balanceCur.bossRef = boss; return; }
    if (balanceCur) balanceEnd("중단");
    let label = name;
    if (name === "후회와 비명의 사랑") label += boss.regretReal ? " (진짜)" : " (가짜)";
    const bal = bossBalance(name);
    balanceCur = {
        boss: label, hpCoef: bal.hp, atkCoef: bal.atk,
        bossMaxHp: boss.maxHp, bossAtk: boss.attackPower,
        enemyAtk: getEnemyAttackPower(), stage, level, playerAtk: Math.round(getAttackPower() * 10) / 10,
        playerMaxHp: maxHp, hpStart: Math.round(hp * 10) / 10,
        ms: 0, taken: 0, hits: 0, phases: 1,
        cheat: !!(testGodMode || testAttack9999), bossRef: boss
    };
}

function balanceTick(ms) {
    if (balanceCur) balanceCur.ms += ms;
}

function balanceDamage(d) {
    if (!balanceCur || !(d > 0)) return;
    balanceCur.taken += d;
    balanceCur.hits++;
}

function balanceDiscard() { balanceCur = null; }

function balanceEnd(result, boss) {
    const c = balanceCur;
    if (!c) return;
    balanceCur = null;
    const ref = boss || c.bossRef;
    const rec = {
        boss: c.boss, result, hpCoef: c.hpCoef, atkCoef: c.atkCoef,
        bossMaxHp: c.bossMaxHp, bossAtk: c.bossAtk, enemyAtk: c.enemyAtk,
        stage: c.stage, level: c.level, playerAtk: c.playerAtk, playerMaxHp: c.playerMaxHp,
        sec: Math.round(c.ms / 100) / 10, taken: Math.round(c.taken * 10) / 10, hits: c.hits,
        phases: c.phases, bossHpLeftPct: result === "패" && ref && ref.maxHp
            ? Math.round(Math.max(0, ref.hp) / ref.maxHp * 100) : 0,
        cheat: c.cheat || !!(testGodMode || testAttack9999)
    };
    balanceLog.push(rec);
    balanceSave();
    console.log("[밸런스]", rec);
}

function balanceCsv() {
    const cols = ["boss", "result", "sec", "taken", "hits", "bossHpLeftPct", "bossMaxHp", "bossAtk", "hpCoef", "atkCoef",
        "enemyAtk", "stage", "level", "playerAtk", "playerMaxHp", "phases", "cheat"];
    return [cols.join(",")].concat(balanceLog.map(r => cols.map(k => r[k]).join(","))).join("\n");
}

// 보스별 요약: 판 수, 승률, 평균 소요 시간, 평균 받은 피해 (치트 사용 기록 제외)
function balanceSummary() {
    const by = {};
    balanceLog.filter(r => !r.cheat && r.result !== "중단").forEach(r => {
        const k = r.boss + " (체력×" + r.hpCoef + " 공격×" + r.atkCoef + ")";
        const o = by[k] || (by[k] = { n: 0, win: 0, sec: 0, taken: 0 });
        o.n++; if (r.result === "승") o.win++; o.sec += r.sec; o.taken += r.taken;
    });
    return Object.keys(by).map(k => {
        const o = by[k];
        return k + " — " + o.n + "판, 승률 " + Math.round(o.win / o.n * 100) + "%, 평균 " +
            (o.sec / o.n).toFixed(1) + "초, 평균 받은 피해 " + (o.taken / o.n).toFixed(1);
    });
}
