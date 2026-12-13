// ====================================
// js/bosses/heaven.js — 보스: 뒤틀린 천국의 연민
//   7개의 '유형'(솔레·루나·마르테·메르쿠리오·지오베·베네레·사투르노)을 무작위 순서로 하나씩 상대한다.
//   유형 하나의 체력 = 보스 본체 체력의 75%. 쓰러뜨리면 즉시 다음 유형으로 넘어가고 플레이어는 최대 체력의 49%를 회복한다.
// ====================================

const HEAVEN_NAME = "뒤틀린 천국의 연민";

const HV_INFO = {
    sole:     { name: "솔레",       color: "#ffd24a" },
    luna:     { name: "루나",       color: "#bcd7ff" },
    marte:    { name: "마르테",     color: "#ff5a4a" },
    mercurio: { name: "메르쿠리오", color: "#4df0e4" },
    giove:    { name: "지오베",     color: "#b08cff" },
    venere:   { name: "베네레",     color: "#ff8fd0" },
    saturno:  { name: "사투르노",   color: "#c9ae7c" }
};

let hv = null;                 // 보스전 상태 (boss.bs와 같은 객체)
let hvChips = [];              // 입력으로 쓰는 칩 (형이상 전환, 결의 사용)
let hvTimers = [];             // 게임 시간 기준 지연 실행
let hvLockMs = 0;              // 플레이어 행동 불가
let hvOutBuffs = [];           // 플레이어가 주는 피해 배율 [{ ms, mult }]
let hvResolve = 0;             // 결의
let hvShield = 0, hvShieldMs = 0;
let hvVuln = 0;                // 마르테: 받는 피해 +20% (중첩)
let hvDotMs = 0, hvDotAcc = 0; // 마르테: 초당 체력 -1
let hvForceDefeat = false;     // 모든 부활을 무시하는 패배
let hvPicker = null;
let hvDoomOn = false;
let _hvDiff = null;

function hvRand(list) { return list[Math.floor(Math.random() * list.length)]; }
function hvAtk() { return hv && hv.boss ? hv.boss.attackPower : getEnemyAttackPower() * 2; }

function hvPickWord(offset = 0) {
    if (!_hvDiff) _hvDiff = words.map(t => ({ t, d: getWordDifficulty(t) }));
    const used = new Set(fallingWords.map(w => w.text));
    hvChips.forEach(c => used.add(c.text));
    const target = Math.min(34, 5 + bossesDefeated * WORD_DIFFICULTY_PER_BOSS) + offset;
    let list = _hvDiff.filter(x => !used.has(x.t));
    let c = list.filter(x => Math.abs(x.d - target) <= 2);
    if (c.length === 0) {
        const m = Math.min(...list.map(x => Math.abs(x.d - target)));
        c = list.filter(x => Math.abs(x.d - target) === m);
    }
    return hvRand(c).t;
}

function hvAfter(ms, fn) { hvTimers.push({ ms, fn }); }

// ---------- 플레이어에게 가해지는 것 ----------
// mult배의 공격. 전격(지오베) 누적과 뇌옥의 +30%를 여기서 처리한다.
function hvHit(mult, label, opts = {}) {
    if (gameOver || !hv) return 0;
    let dmg = hvAtk() * mult * (hv.type === "giove" && hv.s.prison ? 1.3 : 1);
    dmg = Math.round(dmg * 100) / 100;
    const dealt = opts.trueDamage ? loseHpTrue(dmg) : loseHp(dmg);
    updateStatus();
    message.innerText = dealt > 0 ? label + " 체력 -" + fmt(dealt) : "🛡 " + label + " 공격을 막았습니다!";
    if (hp <= 0) { endGame(); return dealt; }
    if (hv.type === "giove" && !opts.noCount) hvGioveCount();
    return dealt;
}

function hvIncoming(damage) {
    damage *= 1 + 0.2 * hvVuln;
    if (hvShield > 0 && damage > 0) {
        const a = Math.min(hvShield, damage);
        hvShield -= a;
        damage -= a;
        showDamagePopup("🛡 -" + fmt(a), "block");
    }
    return damage;
}

function hvOutMult() {
    let m = 1;
    hvOutBuffs.forEach(b => m *= b.mult);
    if (typeof roseBloomMult === "function") m *= roseBloomMult();
    if (typeof pasMult === "function") m *= pasMult();
    return m;
}

function heavenLocked() { return hvLockMs > 0; }

function heavenHealPlayer(ratio, label) {
    const h = Math.ceil(maxHp * ratio);
    if (h <= 0 || hp <= 0) return;
    hp = Math.min(maxHp, hp + h);
    showDamagePopup("+" + h, "heal");
    if (label) message.innerText = label + " 체력 +" + h;
    updateStatus();
}

// ---------- 칩 (입력으로 쓰는 표시) ----------
function hvChipAdd(id, label, diffOffset, pos, onUse) {
    const el = document.createElement("div");
    el.className = "waveChip hvChip " + id;
    el.style.cssText = pos;
    const text = hvPickWord(diffOffset);
    el.innerHTML = "<small></small><b></b>";
    el.firstChild.innerText = label;
    el.lastChild.innerText = displayText(text);
    game.appendChild(el);
    const chip = { id, el, text, label, diffOffset, onUse };
    hvChips.push(chip);
    return chip;
}

function hvChipRemove(id) {
    hvChips = hvChips.filter(c => {
        if (c.id === id) { c.el.remove(); return false; }
        return true;
    });
}

function heavenHandleInput(word) {
    const c = hvChips.find(x => x.text === word);
    if (!c) return false;
    clearTyping();
    c.text = hvPickWord(c.diffOffset);
    c.el.lastChild.innerText = displayText(c.text);
    c.onUse(c);
    return true;
}

function heavenChipPossible(prefix) {
    return hvChips.some(c => c.text.startsWith(prefix));
}

function hvSyncResolveChip() {
    const has = hvChips.some(c => c.id === "resolve");
    if (hvResolve > 0 && !has) {
        hvChipAdd("resolve", "✝ 결의 사용", -1, "left:80%;bottom:10px", hvUseResolve);
    } else if (hvResolve <= 0 && has) {
        hvChipRemove("resolve");
    }
    const c = hvChips.find(x => x.id === "resolve");
    if (c) c.el.firstChild.innerText = "✝ 결의 ×" + hvResolve + " 사용";
}

// ---------- 결의 사용: 화면이 멈추고 보상 선택 ----------
function hvUseResolve() {
    if (hvResolve <= 0 || hvPicker || !gameRunning) return;
    const luna = hv && hv.type === "luna";
    const opts = [
        { name: "⚔ 공세", desc: "5초간 내가 주는 피해 +50%", fn: () => hvOutBuffs.push({ ms: 5000, mult: 1.5, tag: "resolve" }) },
        { name: "🛡 수호", desc: "5초간 최대 체력의 10%만큼 보호막", fn: () => { hvShield += Math.ceil(maxHp * 0.1); hvShieldMs = 5000; } }
    ];
    if (luna) opts.push({ name: "⛪ 대적", desc: "'대적' +1 (붕괴를 늦춘다)", fn: () => { hv.s.ward++; } });
    hvResolve--;
    if (luna) hv.s.usedSince = true;
    hvSyncResolveChip();
    gameRunning = false;
    typing.blur();
    const box = document.createElement("div");
    box.className = "hvPicker";
    box.innerHTML = "<div class='hvPickTitle'>✝ 결의 — 하나를 고르세요 (1·2" + (luna ? "·3" : "") + " 키 / 클릭)</div><div class='hvPickRow'></div>";
    const row = box.lastChild;
    const done = (o) => {
        if (!hvPicker) return;
        document.removeEventListener("keydown", keyHandler, true);
        box.remove();
        hvPicker = null;
        o.fn();
        message.innerText = "✝ 결의: " + o.name + " — " + o.desc;
        gameRunning = true;
        typing.focus();
    };
    const keyHandler = (e) => {
        const i = ["1", "2", "3"].indexOf(e.key);
        if (i >= 0 && opts[i]) { e.preventDefault(); done(opts[i]); }
    };
    opts.forEach((o, i) => {
        const c = document.createElement("div");
        c.className = "hvPickCard";
        c.innerHTML = "<b>" + (i + 1) + ". " + o.name + "</b><br><span>" + o.desc + "</span>";
        c.addEventListener("click", () => done(o));
        row.appendChild(c);
    });
    hvPicker = box;
    document.addEventListener("keydown", keyHandler, true);
    document.getElementById("game").appendChild(box);
}

// ---------- 소환 단어 ----------
function hvSummon(opts = {}) {
    const text = randomWord("", 0, new Set(fallingWords.map(w => w.text)));
    const w = createWordObject(text, "normal", opts.hp || getBaseWordHP());
    w.heavenWord = true;
    w.noXp = true;
    w.hvKind = opts.kind || "";
    w.speedMult = opts.speedMult || 1;
    w.x = opts.x !== undefined ? opts.x : 40 + Math.random() * Math.max(10, game.clientWidth - 80);
    w.y = opts.y !== undefined ? opts.y : 0;
    w.element.style.left = w.x + "px";
    w.element.style.top = w.y + "px";
    w.element.classList.add("heavenWord");
    if (opts.dodge) { w.hvDodge = true; w.element.classList.add("hvDodge"); }
    if (opts.cls) w.element.classList.add(opts.cls);
    if (opts.style) w.element.style.cssText += ";" + opts.style;
    if (opts.vy !== undefined) w.hvVy = opts.vy; // px/ms
    if (opts.still) w.hvStill = true;
    w.onExit = opts.onExit || null;
    return w;
}

function hvWordsOfKind(kind) {
    return fallingWords.filter(w => w.heavenWord && (!kind || w.hvKind === kind));
}

function hvMoveWords(delta) {
    const bottom = game.clientHeight - 65;
    for (const w of fallingWords.slice()) {
        if (!w.heavenWord || w.hvStill) continue;
        if (w.stunMs > 0) { w.stunMs -= delta; continue; }
        if (w.hvVy !== undefined) w.y += w.hvVy * delta;
        else w.y += getFallSpeed(w) * w.speedMult * (delta / 30);
        w.element.style.top = w.y + "px";
        if (w.y > bottom) {
            const idx = fallingWords.indexOf(w);
            if (idx >= 0) removeWord(idx);
            if (w.onExit) w.onExit(w);
            else hvHit(1, "단어가 바닥에 닿았습니다!", { trueDamage: false });
            if (gameOver) return;
        }
    }
}

// ---------- 보스 생성 ----------
function initHeavenBoss(boss) {
    boss.maxHp = Math.ceil(boss.maxHp * 0.75);
    boss.hp = boss.maxHp;
    boss.displayName = HEAVEN_NAME;
    const order = shuffle(Object.keys(HV_INFO));
    hv = boss.bs = { boss, order, idx: -1, type: null, s: {}, doom: false };
    hvResetPlayer(true);
    hvStartType(boss);
}

function hvResetPlayer(keepResolve) {
    hvLockMs = 0; hvOutBuffs = []; hvShield = 0; hvShieldMs = 0; hvVuln = 0; hvDotMs = 0; hvDotAcc = 0;
    hvTimers = [];
    if (!keepResolve) hvResolve = 0;
    typing.classList.remove("hvLocked");
}

function hvTypeCleanup() {
    for (let i = fallingWords.length - 1; i >= 0; i--) {
        if (fallingWords[i].heavenWord) removeWord(i);
    }
    hvChips.filter(c => c.id !== "resolve").forEach(c => c.el.remove());
    hvChips = hvChips.filter(c => c.id === "resolve");
    const ps2 = document.getElementById("hvPlayerTaiji"); if (ps2) ps2.remove();
    if (hv && hv.boss) { const tj = hv.boss.element.querySelector(".taiji"); if (tj) tj.remove(); }
    hvTimers = [];
    hvVuln = 0; hvDotMs = 0;
    hvOutBuffs = hvOutBuffs.filter(b => b.tag === "resolve");
    const boss = hv && hv.boss;
    if (boss) {
        if (boss.telegraph) cancelTelegraph(boss);
        boss.reflecting = false;
        boss.element.classList.remove("reflecting");
        boss.hvDefMs = 0; boss.hvVulnMs = 0; boss.hvInactiveMs = 0; boss.shield = 0;
        setWordLabel(boss, "");
    }
}

function hvStartType(boss) {
    hv.idx++;
    hv.type = hv.order[hv.idx];
    hv.s = {};
    boss.hp = boss.maxHp;
    updateWordHealth(boss);
    const info = HV_INFO[hv.type];
    boss.element.style.transition = "color .5s";
    boss.element.style.color = info.color;
    boss.element.style.textShadow = "0 0 12px " + info.color;
    applyBossBarStyle(boss);
    if (hv.idx > 0) rerollWord(boss);
    HV_INIT[hv.type](boss, hv.s);
    message.innerText = "【" + (hv.idx + 1) + "/7】 " + info.name + " — " + HV_DESC[hv.type];
    heavenHud();
}

// 유형 하나를 쓰러뜨렸을 때. 마지막 유형이면 false(= 실제 처치)
function heavenTypeCleared(boss) {
    if (hv.idx >= hv.order.length - 1) return false;
    const name = HV_INFO[hv.type].name;
    hvTypeCleanup();
    heavenHealPlayer(0.49, "✨ " + name + " 격파! 연민이 상처를 감쌉니다.");
    hvStartType(boss);
    return true;
}

// ---------- 공통 틱 (updateGame 맨 앞에서 호출) ----------
function heavenGlobalTick(delta) {
    if (hvLockMs > 0) {
        hvLockMs = Math.max(0, hvLockMs - delta);
        typing.classList.toggle("hvLocked", hvLockMs > 0);
    }
    hvOutBuffs.forEach(b => b.ms -= delta);
    hvOutBuffs = hvOutBuffs.filter(b => b.ms > 0);
    if (hvShieldMs > 0) {
        hvShieldMs -= delta;
        if (hvShieldMs <= 0) { hvShield = 0; hvShieldMs = 0; }
    }
    if (hvDotMs > 0) {
        hvDotMs -= delta; hvDotAcc += delta;
        while (hvDotAcc >= 1000) {
            hvDotAcc -= 1000;
            loseHpTrue(1);
            updateStatus();
            if (hp <= 0) { endGame(); return; }
        }
    }
    for (const t of hvTimers.slice()) {
        t.ms -= delta;
        if (t.ms <= 0) {
            hvTimers.splice(hvTimers.indexOf(t), 1);
            if (!gameOver) t.fn();
        }
    }
    hvSyncResolveChip();
    if (typeof heavenPerkTick === "function") heavenPerkTick(delta);
}

// 보스가 일정 주기로 무언가 할 때 쓰는 시계 (예고 중에도 시간이 흐르고, 예고가 없을 때만 발동)
function hvCycle(boss, s, key, delta, period, tele, fn) {
    s[key] = (s[key] || 0) + delta;
    if (boss.telegraph || s[key] < period) return;
    s[key] -= period;
    if (tele > 0) startTelegraph(boss, tele, fn); else fn();
}

function updateHeavenBoss(boss, delta) {
    if (gameOver || !hv) return;
    const s = hv.s;
    updateTelegraph(boss, delta);
    if (gameOver) return;
    if (boss.hvDefMs > 0) boss.hvDefMs -= delta;
    if (boss.hvVulnMs > 0) boss.hvVulnMs -= delta;
    if (boss.reflecting && s.reflectMs !== undefined) {
        s.reflectMs -= delta;
        if (s.reflectMs <= 0) { boss.reflecting = false; boss.element.classList.remove("reflecting"); }
    }
    if (boss.hvInactiveMs > 0) {
        boss.hvInactiveMs -= delta;
        if (boss.telegraph) cancelTelegraph(boss);
        boss.element.classList.toggle("stunned", boss.hvInactiveMs > 0);
    } else {
        HV_UPDATE[hv.type](boss, s, delta);
    }
    if (gameOver) return;
    hvMoveWords(delta);
    heavenHud();
}

// ====================================
// 피해 훅 (core/damage.js damageWord에서 호출)
// ====================================
function heavenBeforeDamage(word, damage, direct) {
    if (!hv) return { damage };
    if (word.heavenWord) {
        if (word.hvDodge && Math.random() < 0.5) {
            if (direct) rerollWord(word);
            return { result: { alive: true, damage: 0, dodged: true } };
        }
        return { damage };
    }
    const s = hv.s;
    if (hv.type === "marte") {
        if (word.hvDefMs > 0) {
            if (Math.random() < 0.25) {
                if (direct) rerollWord(word);
                return { result: { alive: true, damage: 0, dodged: true } };
            }
            damage *= 0.8;
        }
        if (word.shield > 0 && damage > 0) {
            const a = Math.min(word.shield, damage);
            word.shield -= a;
            damage -= a;
            showDamagePopup("🛡 보스 보호막", "block");
        }
    }
    if (hv.type === "mercurio") {
        if (s.state === "D" && direct) damage *= 0.35;
        if (s.state === "R" && !direct) damage *= 0.35;
    }
    if (word.hvVulnMs > 0) damage *= 2;
    return { damage };
}

function heavenAfterDamage(word, damage, direct) {
    if (!hv || word.specialBoss !== "heaven") return null;
    const s = hv.s;
    if (damage > 0) {
        if (hv.type === "luna" && direct) {
            s.hits = (s.hits || 0) + 1;
            if (s.hits % 4 === 0) {
                hvResolve++;
                showDamagePopup("✝ 결의 +1", "heal");
            }
        }
        if (hv.type === "sole" && s.def) {
            if ((s.def.kind === "pre" && hv.pform === "양") || (s.def.kind === "comp" && hv.pform === "음")) {
                s.def.amount -= damage;
                if (s.def.amount <= 0) {
                    s.def = null;
                    if (word.telegraph) cancelTelegraph(word);
                    message.innerText = "💥 방어를 꿰뚫었습니다!";
                }
            }
        }
    }
    if (hv.type === "giove" && !s.jin && word.hp > 0 && word.hp <= word.maxHp * 0.4) hvGioveRage(word);
    if (word.hp <= 0 && heavenTypeCleared(word)) {
        return { alive: true, damage, typeCleared: true };
    }
    return null;
}

// 직접 입력(공격)이 일어났을 때 (core/input.js)
function heavenOnDirect(target) {
    if (!hv) return;
    const s = hv.s;
    if (hv.type === "mercurio" && target === hv.boss) hvMercurioOverload(hv.boss, s); // 보스를 직접 공격할 때만
    if (hv.type === "saturno") s.inputs = (s.inputs || 0) + 1;
    if (hv.type === "venere") {
        hvWordsOfKind("bloom").forEach(w => {
            if (w !== target && w.bloom >= 3 && !w.awake) {
                w.awake = true;
                hvHit(1, "🌸 개화한 단어가 움직입니다!");
            }
        });
    }
}

function heavenOnTypo() {
    if (hv && hv.type === "saturno") hv.s.typos = (hv.s.typos || 0) + 1;
}

// ====================================
// 유형별 규칙
// ====================================
const HV_DESC = {
    sole: "형이상(양/음)을 맞춰 강공을 받아내세요.",
    luna: "결의를 모아 대적이 0이 되기 전에 끝내세요.",
    marte: "공세와 보호가 번갈아 옵니다.",
    mercurio: "파괴자/지배자 — 과부하를 관리하세요.",
    giove: "전격이 쌓이면 감전됩니다. 뇌옥을 조심하세요.",
    venere: "단어가 만개하기 전에 정리하세요.",
    saturno: "10초마다 소원이 주어집니다."
};

const HV_INIT = {}, HV_UPDATE = {};

// ---------- 솔레 ----------
HV_INIT.sole = (boss, s) => {
    hv.pform = "양";
    s.form = "음"; s.formClock = 0; s.atk = 0; s.normals = 0; s.lastHeavy = null; s.def = null;
    hvTaijiBoss(boss, "음");
    hvTaijiPlayer("양");
    hvChipAdd("form", "☯ 형이상 전환", 3, "left:20%;bottom:10px", () => {
        hv.pform = hv.pform === "양" ? "음" : "양";
        hvTaijiPlayer(hv.pform);
        message.innerText = "☯ 나의 형이상: " + hv.pform;
    });
};
HV_UPDATE.sole = (boss, s, delta) => {
    s.formClock += delta;
    if (s.formClock >= 10000) {
        s.formClock -= 10000;
        s.form = s.form === "음" ? "양" : "음";
        hvTaijiBoss(boss, s.form);
        message.innerText = "☯ 솔레의 형이상이 " + s.form + "으로 바뀌었습니다!";
    }
    hvCycle(boss, s, "atk", delta, 2000, 600, () => {
        if (s.normals < 2) {
            s.normals++;
            hvHit(1, "솔레의 공격!");
            return;
        }
        s.normals = 0;
        const heavy = hvRand(["focus", "defense"].filter(h => h !== s.lastHeavy));
        s.lastHeavy = heavy;
        if (heavy === "focus") {
            message.innerText = "⚠ 솔레가 집중합니다! 형이상을 확인하세요.";
            startTelegraph(boss, 2000, () => {
                const same = boss.bs.s.form === hv.pform;
                hvHit(1.5 * (same ? 0.5 : 2), same ? "강공(같은 형이상 -50%)!" : "강공(다른 형이상 ×2)!");
            });
        } else {
            const kind = hvRand(["pre", "comp"]);
            const amount = kind === "pre" ? Math.ceil(maxHp * 0.05) : Math.ceil((maxHp - hp) * 0.1);
            s.def = { kind, amount: Math.max(1, amount), max: Math.max(1, amount) };
            message.innerText = "🛡 솔레가 " + (kind === "pre" ? "대비방어(양일 때 공격해 깎기)" : "보완방어(음일 때 공격해 깎기)") + "를 두릅니다! 4초 안에 깨세요.";
            startTelegraph(boss, 4000, () => {
                const left = s.def ? s.def.amount : 0;
                s.def = null;
                if (left > 0) hvHit(2 + left / hvAtk(), "방어가 남았습니다! 폭발!");
            });
        }
    });
};

// ---------- 루나 ----------
HV_INIT.luna = (boss, s) => { s.atk = 0; s.hits = 0; s.ward = 7; s.usedSince = false; };
HV_UPDATE.luna = (boss, s, delta) => {
    if (s.doomed) return;
    hvCycle(boss, s, "atk", delta, 3000, 600, () => {
        hvHit(1, "루나의 공격!");
        if (gameOver) return;
        if (s.usedSince) {
            s.usedSince = false;
            hvHit(2, "결의를 응징합니다!", { noCount: true });
            if (gameOver) return;
        }
        s.ward--;
        if (s.ward <= 0) hvDoom();
    });
};

function hvDoom() {
    if (hvDoomOn) return;
    hvDoomOn = true;
    if (hv) hv.s.doomed = true;
    gameRunning = false;
    typing.blur();
    const box = document.createElement("div");
    box.className = "hvDoom";
    box.innerHTML = "<div class='hvBigCross'></div>";
    document.getElementById("game").appendChild(box);
    message.innerText = "✝ 대적이 0이 되었다……";
    const crosses = [];
    for (let i = 0; i < 28; i++) {
        const c = document.createElement("div");
        c.className = "hvSmallCross";
        c.style.left = (4 + Math.random() * 92) + "%";
        c.style.top = (4 + Math.random() * 88) + "%";
        c.style.fontSize = ((22 + Math.random() * 40) * (1 + Math.random() * 2)).toFixed(0) + "px";
        c.style.animationDelay = "0s";
        c.innerHTML = "<i>✝</i>";
        crosses.push(c);
    }
    const at = (ms, fn) => setTimeout(() => { if (!gameOver) fn(); }, ms);
    at(450, () => hammerShake()); // 큰 십자가가 꽂히는 순간
    at(900, () => {
        game.classList.add("hvTremor");
        crosses.forEach((c, i) => setTimeout(() => box.appendChild(c), i * 25));
        setTimeout(() => game.classList.remove("hvTremor"), 28 * 25 + 600);
    });
    at(2300, () => box.classList.add("dark"));
    at(3300, () => box.classList.add("red"));
    at(4300, () => {
        box.classList.add("shatter");
        box.querySelectorAll(".hvSmallCross,.hvBigCross").forEach(c => {
            c.style.setProperty("--dx", (Math.random() * 600 - 300) + "px");
            c.style.setProperty("--dy", (200 + Math.random() * 500) + "px");
            c.style.setProperty("--rot", (Math.random() * 720 - 360) + "deg");
        });
    });
    at(5000, () => {
        game.classList.remove("hvTremor");
        screenSlash(game, () => {
            box.remove();
            hvDoomOn = false;
            hvForceDefeat = true;
            hp = 0;
            updateStatus();
            endGame();
        }, { red: true });
    });
}

// ---------- 마르테 ----------
const MARTE_OFF = ["o1", "o2", "o3", "o4", "o5", "o6"];
const MARTE_PRO = ["p1", "p2", "p3", "p4", "p5", "p6"];

function marteOffense(boss, s, id) {
    const m = s.nextDouble ? 2 : 1;
    if (s.nextDouble) { s.nextDouble = false; message.innerText = "💢 강화된 공세!"; }
    s.lastOff = id;
    switch (id) {
        case "o1": hvHit(2 * m, "마르테의 맹공!"); break;
        case "o2": hvHit(1.5 * m, "마르테의 관통 일격!", { trueDamage: true }); break;
        case "o3":
            hvHit(1 * m, "마르테의 연타!");
            hvAfter(400, () => hvHit(1 * m, "마르테의 연타!"));
            break;
        case "o4": hvHit(1 * m, "마르테의 제압!"); hvLockMs = Math.max(hvLockMs, 1500); break;
        case "o5": hvHit(1.5 * m, "마르테의 위압!"); hvOutBuffs.push({ ms: 2000, mult: 0.7 }); break;
        case "o6": hvHit(1.3 * m, "마르테의 출혈!"); hvDotMs = 5000; hvDotAcc = 0; break;
    }
}

function marteProtect(boss, s, id) {
    switch (id) {
        case "p1": boss.hvDefMs = 4000; message.innerText = "🛡 마르테가 방어 태세! (4초 피해 -20%, 회피 25%)"; break;
        case "p2":
            boss.reflecting = true; s.reflectMs = 3000;
            boss.element.classList.add("reflecting");
            message.innerText = "🔁 마르테가 반사 태세! 3초간 직접 공격하면 되돌려받습니다.";
            break;
        case "p3": message.innerText = "🔂 마르테가 직전 공세를 되풀이합니다!"; marteOffense(boss, s, s.lastOff || "o1"); break;
        case "p4": hvVuln++; message.innerText = "☠ 낙인! 내가 받는 피해 +" + (hvVuln * 20) + "%"; break;
        case "p5": s.nextDouble = true; message.innerText = "💢 마르테의 다음 공세가 2배가 됩니다!"; break;
        case "p6": boss.shield = Math.ceil(boss.maxHp * 0.07); message.innerText = "🛡 마르테가 보호막을 두릅니다! (" + boss.shield + ")"; break;
    }
}

HV_INIT.marte = (boss, s) => { s.clock = 0; s.turn = "off"; s.offBag = []; s.proBag = []; s.lastOff = null; s.nextDouble = false; };
HV_UPDATE.marte = (boss, s, delta) => {
    s.clock += delta;
    if (s.clock < 2000) return;
    s.clock -= 2000;
    const bag = s.turn === "off" ? "offBag" : "proBag";
    if (s[bag].length === 0) s[bag] = shuffle(s.turn === "off" ? MARTE_OFF.slice() : MARTE_PRO.slice());
    const id = s[bag].pop();
    if (s.turn === "off") marteOffense(boss, s, id); else marteProtect(boss, s, id);
    s.turn = s.turn === "off" ? "pro" : "off";
};

// ---------- 메르쿠리오 ----------
HV_INIT.mercurio = (boss, s) => {
    s.state = "D"; s.stateClock = 0; s.ov = { D: 0, R: 0 }; s.act = 0; s.actTurn = 0; s.rush = null;
};

function hvMercurioSetState(boss, s, st) {
    s.state = st; s.stateClock = 0; s.actTurn = 0; s.act = 0;
    message.innerText = st === "D" ? "💥 메르쿠리오: 파괴자 — 직접 공격이 -65%!" : "👑 메르쿠리오: 지배자 — 추가 피해가 -65%!";
}

function hvMercurioOverload(boss, s) {
    if (boss.hvInactiveMs > 0) return;
    const side = s.state;
    s.ov[side] = Math.min(20, s.ov[side] + 1);
    if (Math.abs(s.ov.D - s.ov.R) >= 12) {
        s.ov = { D: 0, R: 0 }; s.rush = null;
        hvHit(4.9, "⚡ 과부하 불균형!");
        return;
    }
    if (s.ov.D >= 20 && s.ov.R >= 20) {
        s.ov = { D: 0, R: 0 }; s.rush = null;
        boss.hvInactiveMs = 5000; boss.hvVulnMs = 5000;
        message.innerText = "✨ 두 과부하가 모두 가득 찼습니다! 메르쿠리오가 5초간 멈추고 피해를 2배로 받습니다!";
        return;
    }
    if (s.ov[side] >= 20 && !s.rush) {
        const other = side === "D" ? "R" : "D";
        hvMercurioSetState(boss, s, other);
        s.rush = { side: other, ms: 2000 };
        message.innerText = "⚠ 과부하 한계! 상태가 전환되었습니다 — 2초 안에 반대쪽도 20을 채우세요!";
    }
}

HV_UPDATE.mercurio = (boss, s, delta) => {
    if (s.rush) {
        s.rush.ms -= delta;
        if (s.rush.ms <= 0) {
            s.rush = null;
            s.ov = { D: 0, R: 0 };
            hvHit(49, "💀 과부하 폭주!", { trueDamage: true });
            if (gameOver) return;
        }
    }
    s.stateClock += delta;
    if (s.stateClock >= 15000) hvMercurioSetState(boss, s, s.state === "D" ? "R" : "D");
    s.act += delta;
    if (s.act >= 2000) {
        s.act -= 2000;
        const attackTurn = s.state === "D" ? s.actTurn % 2 === 0 : s.actTurn % 2 === 1;
        s.actTurn++;
        if (attackTurn) hvHit(1.4, "메르쿠리오의 공격!");
        else if (s.state === "D") hvSummon({ kind: "merc", speedMult: 3 });
        else hvSummon({ kind: "merc", dodge: true });
    }
};

// ---------- 지오베 ----------
const FIB = [0, 1, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377, 610, 987];

HV_INIT.giove = (boss, s) => {
    s.shock = 0; s.jin = false; s.seven = 0; s.atk = 0; s.prison = null; s.prisonAtk = 0; s.prisonN = 0;
};

function hvGioveCount() {
    const s = hv.s;
    s.shock++;
    if (s.shock >= (s.jin ? 4 : 5)) {
        s.shock = 0;
        const dealt = loseHp(Math.round(hvAtk() * 2.5 * 100) / 100);
        hvLockMs = Math.max(hvLockMs, 2000);
        updateStatus();
        message.innerText = "⚡ 감전! 체력 -" + fmt(dealt) + " · 2초간 행동 불가";
        if (hp <= 0) endGame();
    }
}

function hvGioveRage(boss) {
    const s = hv.s;
    s.jin = true;
    message.innerText = "⚡ 전격이 전격-진으로 변합니다! 뇌옥이 소환됩니다!";
    const p = hvSummon({ kind: "prison", hp: Math.ceil(boss.maxHp * 0.49), still: true, x: game.clientWidth * 0.18, y: 90 });
    p.element.classList.add("hvPrison");
    setWordLabel(p, "뇌옥");
    s.prison = p;
}

HV_UPDATE.giove = (boss, s, delta) => {
    if (s.prison && !fallingWords.includes(s.prison)) { s.prison = null; message.innerText = "💥 뇌옥을 부쉈습니다!"; }
    s.seven += delta;
    if (s.seven >= 7000) {
        s.seven -= 7000;
        hvHit(1, "⚡ 낙뢰!", { trueDamage: true });
        if (gameOver) return;
    }
    if (s.prison) {
        s.prisonAtk += delta;
        if (s.prisonAtk >= 2000) {
            s.prisonAtk -= 2000;
            const n = Math.min(s.prisonN, FIB.length - 1);
            s.prisonN++;
            const dmg = FIB[n] * (1 + (getEnemyAttackPower() - 1) * 0.5);
            const dealt = loseHp(dmg);
            updateStatus();
            message.innerText = "🔒 뇌옥의 공격! 체력 -" + fmt(dealt);
            if (hp <= 0) { endGame(); return; }
        }
    }
    s.atk += delta;
    if (s.atk >= 2000 && !boss.telegraph) {
        s.atk -= 2000;
        if (Math.random() < 0.5) hvHit(1.5, "지오베의 일격!");
        else { hvHit(0.5, "지오베의 연격!"); hvAfter(300, () => hvHit(0.5, "지오베의 연격!")); }
        if (gameOver) return;
        const vy = (game.clientHeight - 65) / 2000;
        hvSummon({
            kind: "bolt", vy,
            cls: "hvBolt",
            onExit: () => hvHit(2, "⚡ 놓친 번개!")
        });
    }
};

// ---------- 베네레 ----------
function hvBloomLabel(w) {
    setWordLabel(w, w.bloom >= 3 ? "만개" : "");
    w.element.classList.toggle("bloomed", w.bloom >= 3);
    // 개화 스택마다 단어 주변(12시 방향 기준 0°, 120°, 240°)에 분홍 꽃잎 1장씩
    w.element.querySelectorAll(".bloomPetal").forEach(p => p.remove());
    const rx = w.element.offsetWidth / 2 + 10, ry = w.element.offsetHeight / 2 + 10;
    for (let i = 0; i < Math.min(3, w.bloom); i++) {
        const deg = i * 120, rad = deg * Math.PI / 180;
        const p = document.createElement("span");
        p.className = "bloomPetal";
        p.style.left = "calc(50% + " + (Math.sin(rad) * rx).toFixed(1) + "px)";
        p.style.top = "calc(50% + " + (-Math.cos(rad) * ry).toFixed(1) + "px)";
        p.style.transform = "translate(-50%,-50%) rotate(" + deg + "deg)";
        w.element.appendChild(p);
    }
}

function hvBloomWord(x, y, bloom, awake) {
    const w = hvSummon({ kind: "bloom", still: true, x, y });
    w.bloom = bloom; w.awake = !!awake; w.bloomAtk = 0;
    hvBloomLabel(w);
    return w;
}

HV_INIT.venere = (boss, s) => {
    s.target = null; s.clock = 0; s.bossBloom = 0; s.atk = 0; s.summon = 0;
    const W = game.clientWidth;
    [0.25, 0.5, 0.75].forEach((r, i) => hvBloomWord(W * r, i === 1 ? 350 : 150, 0, false));
};

HV_UPDATE.venere = (boss, s, delta) => {
    const ws = hvWordsOfKind("bloom");
    // 개화한 단어의 지속 공격
    ws.forEach(w => {
        if (w.bloom >= 3 && w.awake) {
            w.bloomAtk += delta;
            if (w.bloomAtk >= 2000) {
                w.bloomAtk -= 2000;
                hvHit(1, "🌸 만개한 단어의 공격!");
            }
        }
    });
    if (gameOver) return;
    if (ws.length === 0 && s.bossBloom < 3) {
        s.bossBloom = 3;
        boss.element.classList.add("bloomed");
        message.innerText = "🌸 모든 단어가 사라지자 보스가 만개합니다!";
    }
    if (ws.length > 0) {
        s.clock += delta;
        if (s.clock >= 2000) {
            s.clock -= 2000;
            if (!s.target || !fallingWords.includes(s.target) || s.target.bloom >= 3) {
                const c = ws.filter(w => w.bloom < 3);
                s.target = c.length ? hvRand(c) : null;
            }
            if (s.target) {
                s.target.bloom++;
                hvBloomLabel(s.target);
                if (s.target.bloom >= 3) message.innerText = "🌸 단어가 만개했습니다! 다른 단어를 입력하면 깨어납니다.";
            }
        }
    }
    if (s.bossBloom >= 3) {
        s.atk += delta;
        if (s.atk >= 2000) { s.atk -= 2000; hvHit(1.49, "베네레의 공격!"); }
        if (gameOver) return;
        s.summon += delta;
        if (s.summon >= 6000) {
            s.summon -= 6000;
            hvBloomWord(40 + Math.random() * (game.clientWidth - 80), 120 + Math.random() * 200, 3, true);
        }
    }
};

// ---------- 사투르노 ----------
const SAT_SEQ = [0.5, 0.75, 1, 1.25, 1.5];
const SAT_WISH = {
    clean: "오타 없이 보내기",
    many: "단어 5개 이상 입력",
    few: "단어 4개 이하 입력"
};

function hvSaturnoNewWish(s) {
    s.wish = hvRand(Object.keys(SAT_WISH));
    s.typos = 0; s.inputs = 0; s.wishClock = 0; s.seq = 0;
    message.innerText = "🌙 사투르노의 소원: " + SAT_WISH[s.wish] + " (10초)";
}

HV_INIT.saturno = (boss, s) => { s.atk = 0; hvSaturnoNewWish(s); };
HV_UPDATE.saturno = (boss, s, delta) => {
    s.wishClock += delta;
    if (s.wishClock >= 10000) {
        const ok = (s.wish === "clean" && s.typos === 0) ||
                   (s.wish === "many" && s.inputs >= 5) ||
                   (s.wish === "few" && s.inputs <= 4);
        if (ok) {
            boss.hvVulnMs = 3000;
            message.innerText = "✨ 소원 성취! 3초간 사투르노가 받는 피해 ×2!";
        } else {
            const dealt = loseHp(49);
            updateStatus();
            message.innerText = "💔 소원 실패! 체력 -" + fmt(dealt);
            if (hp <= 0) { endGame(); return; }
        }
        hvSaturnoNewWish(s);
    }
    hvCycle(boss, s, "atk", delta, 2000, 600, () => {
        const m = SAT_SEQ[s.seq % SAT_SEQ.length];
        s.seq++;
        hvHit(m, "사투르노의 공격(×" + m + ")!");
    });
};

// ====================================
// HUD / 정리
// ====================================
function hvStateLine() {
    const s = hv.s;
    if (hv.type === "sole") return "☯ 솔레 형이상: " + s.form + " · 나: " + hv.pform;
    if (hv.type === "mercurio") return s.state === "D" ? "💥 파괴자" : "👑 지배자";
    if (hv.type === "venere") return s.bossBloom >= 3 ? "🌸 보스 만개" : "🌱 보스 개화 " + s.bossBloom + "/3";
    return "";
}

// 음양 표식 (양: 흰 바탕+검은 점 / 음: 검은 바탕+흰 점)
function hvTaijiBoss(boss, form) {
    let el = boss.element.querySelector(".taiji");
    if (!el) { el = document.createElement("span"); boss.element.appendChild(el); }
    el.className = "taiji bossTaiji " + (form === "양" ? "yang" : "yin");
}

function hvTaijiPlayer(form) {
    let el = document.getElementById("hvPlayerTaiji");
    if (!el) {
        el = document.createElement("div");
        el.id = "hvPlayerTaiji";
        game.appendChild(el);
    }
    el.className = "taiji playerTaiji " + (form === "양" ? "yang" : "yin");
    el.title = "나의 형이상: " + form;
}

function heavenHud() {
    if (!hv) return;
    const s = hv.s, boss = hv.boss;
    const info = HV_INFO[hv.type];
    let h = "<strong style='color:" + info.color + "'>" + HEAVEN_NAME + " — " + info.name +
        " (" + (hv.idx + 1) + "/7)</strong><br>";
    const stateEl = document.getElementById("hvStateText");
    stateEl.innerText = hvStateLine();
    const extra = [];
    if (hvLockMs > 0) extra.push("⛓ 행동 불가 " + (hvLockMs / 1000).toFixed(1));
    if (hvVuln > 0) extra.push("☠ 받는 피해 +" + hvVuln * 20 + "%");
    if (hvShield > 0) extra.push("🛡 " + fmt(hvShield));
    if (hvResolve > 0) extra.push("✝ 결의 " + hvResolve);
    switch (hv.type) {
        case "sole":
            h += "나 " + hv.pform + " / 솔레 " + s.form + " · 일반공격 " + s.normals + "/2" +
                (s.def ? " · 🛡 " + (s.def.kind === "pre" ? "대비(양)" : "보완(음)") + " " + fmt(s.def.amount) : "");
            break;
        case "luna":
            h += "대적 " + s.ward + " · 적중 " + (s.hits % 4) + "/4 (결의 " + hvResolve + ")";
            break;
        case "marte":
            h += "다음: " + (s.turn === "off" ? "공세" : "보호") + (s.nextDouble ? " · 다음 공세 ×2" : "") +
                (boss.shield > 0 ? " · 보호막 " + fmt(boss.shield) : "");
            break;
        case "mercurio":
            h += (s.state === "D" ? "파괴자" : "지배자") + " · 과부하 파괴 " + s.ov.D + "/20 · 지배 " + s.ov.R + "/20" +
                (s.rush ? " · ⚠ " + (s.rush.ms / 1000).toFixed(1) + "s" : "") +
                (boss.hvInactiveMs > 0 ? " · 정지 " + (boss.hvInactiveMs / 1000).toFixed(1) : "");
            break;
        case "giove":
            h += (s.jin ? "전격-진 " : "전격 ") + s.shock + "/" + (s.jin ? 4 : 5) + (s.prison ? " · 🔒 뇌옥" : "");
            break;
        case "venere":
            h += "남은 꽃 " + hvWordsOfKind("bloom").length + (s.bossBloom >= 3 ? " · 보스 만개" : "");
            break;
        case "saturno":
            h += "소원: " + SAT_WISH[s.wish] + " (" + Math.max(0, (10 - s.wishClock / 1000)).toFixed(1) + "s) · 오타 " +
                s.typos + " · 입력 " + s.inputs;
            break;
    }
    if (extra.length) h += "<br>" + extra.join(" · ");
    setBossHud(h);
}

function heavenCleanup() {
    hvChips.forEach(c => c.el.remove());
    hvChips = [];
    const ps = document.getElementById("hvPlayerTaiji"); if (ps) ps.remove();
    const st = document.getElementById("hvStateText"); if (st) st.innerText = "";
    if (hvPicker) { hvPicker.remove(); hvPicker = null; }
    document.querySelectorAll(".hvDoom").forEach(e => e.remove());
    hvDoomOn = false;
    for (let i = fallingWords.length - 1; i >= 0; i--) {
        if (fallingWords[i].heavenWord) removeWord(i);
    }
    hvLockMs = 0; hvOutBuffs = []; hvShield = 0; hvShieldMs = 0; hvVuln = 0; hvDotMs = 0; hvTimers = [];
    typing.classList.remove("hvLocked");
    hv = null;
}

function heavenResetAll() {
    heavenCleanup();
    hvResolve = 0;
    hvForceDefeat = false;
}
