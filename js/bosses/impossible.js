// ====================================
// js/bosses/impossible.js — 보스: 불가능의 사고와 실현
// ====================================

// ====================================
// 불가능의 사고와 실현
// ====================================

// 각 형태의 최대 체력(n) = 보스 체력의 66%. 저장한 피해가 n의 2/3 이상이면 발악.
const IMPOSSIBLE_FORMS = [
    { id: "fore", name: "예지", color: "#d6203c" },
    { id: "order", name: "질서", color: "#b66bff" },
    { id: "perfect", name: "완벽", color: "#4aa3ff" },
    { id: "doubt", name: "의심", color: "#ffe14d" }
];

const IMPOSSIBLE_CAP_RATIO = 0.66;

const IMPOSSIBLE_DESPERATE_RATIO = 2 / 3;

let incomingDamageBonus = 0;

 // 본체의 저주로 늘어난 받는 피해 (0.5씩 중첩)

// 입력 잠금 (행동 불가)
function lockTyping(ms) {
    typing.disabled = true;
    typing.blur();
    clearTimeout(typingLockTimeout);
    typingLockTimeout = setTimeout(() => {
        if (!gameOver) {
            typing.disabled = false;
            typing.focus();
        }
    }, ms);
}

// ---------- 방어 (3초간 받는 피해 50% 감소, 사용 후 3초 재사용 대기) ----------
let impDef = null;

function impDefInit() {
    impDefCleanup();
    const used = new Set(fallingWords.map(w => w.text));
    const text = randomWord("", 0, used);
    const el = document.createElement("div");
    el.className = "waveChip def";
    el.style.cssText = "left:50%;bottom:10px";
    el.innerHTML = "<small>🛡 방어</small><b></b>";
    el.lastChild.innerText = displayText(text);
    game.appendChild(el);
    impDef = { el, text, ms: 0, cd: 0 };
}

function impDefCleanup() {
    if (impDef) impDef.el.remove();
    impDef = null;
}

// 받는 피해 배율 (loseHp에서 곱한다)
function impossibleDefenseFactor() {
    return impDef && impDef.ms > 0 ? 0.5 : 1;
}

function impDefUpdateView() {
    const d = impDef;
    if (!d) return;
    d.el.classList.toggle("on", d.ms > 0);
    d.el.classList.toggle("locked", d.ms <= 0 && d.cd > 0);
    d.el.firstChild.innerText = d.ms > 0 ? "🛡 방어 중 " + (d.ms / 1000).toFixed(1)
        : d.cd > 0 ? "⏳ 재정비 " + (d.cd / 1000).toFixed(1) : "🛡 방어";
}

function impDefTick(delta) {
    const d = impDef;
    if (!d) return;
    if (d.ms > 0) {
        d.ms -= delta;
        if (d.ms <= 0) { d.ms = 0; d.cd = 3000; }
    } else if (d.cd > 0) {
        d.cd = Math.max(0, d.cd - delta);
    }
    impDefUpdateView();
}

function impossibleHandleInput(word) {
    const d = impDef;
    if (!d || !bossActive || word !== d.text) return false;
    clearTyping();
    const used = new Set(fallingWords.map(w => w.text));
    d.text = randomWord("", 0, used);
    d.el.lastChild.innerText = displayText(d.text);
    if (d.ms > 0 || d.cd > 0) {
        message.innerText = "🛡 방어를 재정비하는 중입니다!";
        return true;
    }
    d.ms = 3000;
    message.innerText = "🛡 방어 자세! 3초간 받는 피해가 50% 감소합니다.";
    impDefUpdateView();
    return true;
}

function impossibleChipPossible(prefix) {
    return !!impDef && impDef.text.startsWith(prefix);
}

function initImpossibleBoss(boss) {
    impDefInit();
    boss.bs = {
        forms: IMPOSSIBLE_FORMS.map(f => ({ ...f, stored: 0, banned: false })),
        current: Math.floor(Math.random() * IMPOSSIBLE_FORMS.length),
        clock: 0, attackClock: 0, mainTele: false, mainDone: false,
        lastAttackForm: null, streak: 0, formless: false,
        guardReady: false, lastDamage: 0,
        t: 0, queue: [], bodyClock: 0, bodyCount: 0
    };
    boss.bs.guardReady = boss.bs.forms[boss.bs.current].id === "fore";
    incomingDamageBonus = 0;
    applyImpossibleVisual(boss);
    updateImpossibleFx(boss);
}

function applyImpossibleVisual(boss) {
    const st = boss.bs;
    const nameEl = boss.element.children[1];
    if (st.formless) {
        nameEl.style.display = "inline-block";
        nameEl.style.background = "linear-gradient(90deg, #000 0%, #fff 50%, #000 100%)";
        nameEl.style.webkitBackgroundClip = "text";
        nameEl.style.backgroundClip = "text";
        nameEl.style.webkitTextFillColor = "transparent";
        nameEl.style.filter = "drop-shadow(0 0 3px rgba(255,255,255,.85))";
        nameEl.style.textShadow = "none";
    } else {
        nameEl.style.display = "";
        nameEl.style.background = "";
        nameEl.style.webkitBackgroundClip = "";
        nameEl.style.backgroundClip = "";
        nameEl.style.webkitTextFillColor = "";
        nameEl.style.filter = "";
    }
    boss.element.style.color = st.formless ? "" : st.forms[st.current].color;
    boss.element.style.textShadow =
        st.formless ? "none" : "0 0 12px " + st.forms[st.current].color;
}

function impossibleCap(boss) {
    return boss.maxHp * IMPOSSIBLE_CAP_RATIO;
}

function isDesperate(boss) {
    const st = boss.bs;
    if (st.formless) return false;
    return st.forms[st.current].stored >=
        impossibleCap(boss) * IMPOSSIBLE_DESPERATE_RATIO;
}

function usableForms(boss) {
    return boss.bs.forms.map((f, i) => ({ f, i })).filter(x => !x.f.banned);
}

function queueBoss(st, delay, fn) {
    st.queue.push({ at: st.t + delay, fn });
}

function runBossQueue(st) {
    const due = st.queue.filter(item => item.at <= st.t);
    st.queue = st.queue.filter(item => item.at > st.t);
    for (const item of due) {
        if (gameOver) return;
        item.fn();
    }
}

function transformImpossible(boss, index) {
    const st = boss.bs;
    st.current = index;
    st.guardReady = st.forms[index].id === "fore"; // 예지: 변환 후 첫 공격 방어
    applyImpossibleVisual(boss);
    syncGuardShield(boss);
    message.innerText = "불가능의 사고와 실현이 " + st.forms[index].name + " 형태로 변환!";
}

// 예지(첫 공격 방어) / 완벽(피해 회피) 패시브. 막았다면 결과 객체를 돌려준다.
function impossibleDefend(boss, damage, direct) {
    const st = boss.bs;
    const form = st.forms[st.current];

    if (form.id === "fore" && direct && st.guardReady) {
        st.guardReady = false;
        st.lastDamage = 0;
        let counter = 0;
        breakGuardShield(boss, isDesperate(boss));
        if (isDesperate(boss)) {
            // 발악: 방어 후 공격력의 50%로 반격
            counter = loseHp(boss.attackPower * 0.5);
            updateStatus();
        }
        return { alive: true, damage: 0, blocked: true, counter };
    }

    if (form.id === "perfect") {
        const chance = isDesperate(boss) ? 0.75 : 0.3;
        if (Math.random() < chance) {
            showDodgeEffect(boss);
            if (direct) st.lastDamage = 0;
            return { alive: true, damage: 0, dodged: true };
        }
    }
    return null;
}

// 피해를 받으면 현재 형태에 저장. 한도에 도달하면 그 형태는 소멸하고 즉시 다른 형태로 변환.
function storeImpossibleDamage(boss, damage, direct) {
    const st = boss.bs;
    const form = st.forms[st.current];
    form.stored += damage;
    if (direct) st.lastDamage = damage;
    if (form.stored >= impossibleCap(boss)) {
        form.stored = impossibleCap(boss);
        form.banned = true;
        const options = usableForms(boss);
        if (options.length === 0) {
            st.formless = true;
            if (boss.telegraph && boss.telegraph.owner === "form") cancelTelegraph(boss);
            applyImpossibleVisual(boss);
            message.innerText = "모든 형태가 소멸했습니다! 이제 직접 공격할 수 있습니다!";
        } else {
            const pick = options[Math.floor(Math.random() * options.length)];
            transformImpossible(boss, pick.i);
            message.innerText = form.name + " 형태 소멸! " + message.innerText;
        }
    }
}

function bossCenter(boss) {
    return { x: boss.x, y: boss.y + boss.element.offsetHeight / 2 };
}

// 예지의 방어막: 방어 대기 중에만 원형 방어막을 보여준다
function syncGuardShield(boss) {
    const st = boss.bs;
    const want = !st.formless && st.forms[st.current].id === "fore" && st.guardReady;
    if (want && !boss.guardEl) {
        const size = Math.max(boss.element.offsetWidth, boss.element.offsetHeight) + 70;
        const el = document.createElement("div");
        el.className = "guard-shield";
        el.style.width = size + "px";
        el.style.height = size + "px";
        boss.element.appendChild(el);
        boss.guardEl = el;
    } else if (!want && boss.guardEl) {
        boss.guardEl.remove();
        boss.guardEl = null;
    }
}

// 방어막이 깨지는 효과. 발악이면 파편이 멀리 퍼지며 충격파가 반격한다.
function breakGuardShield(boss, desperate) {
    if (boss.guardEl) {
        boss.guardEl.remove();
        boss.guardEl = null;
    }
    const c = bossCenter(boss);
    const n = desperate ? 18 : 10;
    for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2 + Math.random() * 0.3;
        const dist = desperate ? 220 + Math.random() * 180 : 60 + Math.random() * 50;
        const shard = document.createElement("div");
        shard.className = "guard-shard" + (desperate ? " big" : "");
        shard.style.left = c.x + "px";
        shard.style.top = c.y + "px";
        shard.style.setProperty("--dx", Math.cos(ang) * dist + "px");
        shard.style.setProperty("--dy", Math.sin(ang) * dist + "px");
        shard.style.setProperty("--rot", (Math.random() * 720 - 360) + "deg");
        game.appendChild(shard);
        setTimeout(() => shard.remove(), 1050);
    }
    if (desperate) {
        const wave = document.createElement("div");
        wave.className = "guard-wave";
        wave.style.left = c.x + "px";
        wave.style.top = c.y + "px";
        game.appendChild(wave);
        setTimeout(() => wave.remove(), 850);
    }
}

// 완벽의 회피: 슈슉 하고 빠르게 비껴나는 느낌
function showDodgeEffect(boss) {
    const el = boss.element;
    el.classList.remove("dodge-dash");
    void el.offsetWidth;
    el.classList.add("dodge-dash");
    setTimeout(() => el.classList.remove("dodge-dash"), 360);

    const c = bossCenter(boss);
    for (let i = 0; i < 4; i++) {
        const streak = document.createElement("div");
        streak.className = "dodge-streak";
        streak.style.left = (c.x - 100) + "px";
        streak.style.top = (c.y + (i - 1.5) * 16) + "px";
        streak.style.animationDelay = (i * 0.035) + "s";
        game.appendChild(streak);
        setTimeout(() => streak.remove(), 520);
    }
    const label = document.createElement("div");
    label.className = "dodge-text";
    label.innerText = "회피!";
    label.style.left = c.x + "px";
    label.style.top = (c.y - el.offsetHeight / 2 - 12) + "px";
    game.appendChild(label);
    setTimeout(() => label.remove(), 620);
}

// 모서리 형태 색(예지/질서/완벽/의심 = 좌상/우상/좌하/우하) 및 본체 어둠
function updateImpossibleFx(boss) {
    const st = boss.bs;
    const fx = document.getElementById("formFx");
    fx.style.display = "block";
    const corners = fx.querySelectorAll(".form-corner");
    st.forms.forEach((f, i) => {
        const el = corners[i];
        el.style.setProperty("--c", f.color);
        el.style.display = f.banned ? "none" : "block";
        const desperate = !f.banned && f.stored >=
            impossibleCap(boss) * IMPOSSIBLE_DESPERATE_RATIO;
        el.classList.toggle("desperate", desperate);
        el.classList.toggle("current", !st.formless && i === st.current);
    });
    document.getElementById("bodyDark").classList.toggle("show", st.formless);
    applyBossBarStyle(boss); // 상단 체력바 색 + 형태별 4등분 체력
}

function showBossShockwave() {
    const shockwave = document.createElement("div");
    shockwave.id = "bossShockwave";
    game.appendChild(shockwave);
    setTimeout(() => shockwave.remove(), 700);
}

// 질서의 형태: 공격으로 플레이어가 행동 불가가 되면, 마지막으로 준 피해를 회복
function hammerShake() {
    game.classList.remove("hammer-shake");
    void game.offsetWidth;
    game.classList.add("hammer-shake");
    setTimeout(() => game.classList.remove("hammer-shake"), 520);
}

function showLockText() {
    const el = document.createElement("div");
    el.className = "lock-text";
    el.innerText = "행동 불가!";
    game.appendChild(el);
    setTimeout(() => el.remove(), 1600);
}

function orderLock(boss) {
    const st = boss.bs;
    const wasLocked = typing.disabled;
    lockTyping(2000);
    hammerShake();
    showLockText();
    if (wasLocked) return;
    const order = st.forms.find(f => f.id === "order");
    if (order && st.lastDamage > 0) {
        order.stored = Math.max(0, order.stored - st.lastDamage);
        message.innerText += " 🔒 행동 불가! 질서가 피해 " + fmt(st.lastDamage) + " 회복";
        st.lastDamage = 0;
    } else {
        message.innerText += " 🔒 행동 불가!";
    }
}

// 의심의 형태: 준 피해만큼 다른(변환 가능한) 형태가 피해 회복. 마지막 형태면 자신이 회복.
function doubtHeal(boss, amount) {
    const st = boss.bs;
    const others = usableForms(boss).filter(x => x.i !== st.current);
    const targets = others.length > 0 ? others.map(x => x.f) : [st.forms[st.current]];
    targets.forEach(f => { f.stored = Math.max(0, f.stored - amount); });
}

function formAttack(boss) {
    const st = boss.bs;
    if (st.formless) return;
    const form = st.forms[st.current];
    const A = boss.attackPower;
    const d = isDesperate(boss);

    // 같은 형태가 연속 2번 공격한 뒤의 공격은 강공
    if (st.lastAttackForm === st.current) st.streak++;
    else { st.streak = 1; st.lastAttackForm = st.current; }
    const heavy = st.streak >= 3;
    const label = form.name + "의 " + (heavy ? "강공" : "공격") + "!";
    st.mainDone = true;

    if (form.id === "fore") {
        const dmg = A * (d ? 1.2 : 1);
        if (!heavy) {
            bossHitPlayer(dmg, label);
        } else {
            for (let i = 0; i < 3; i++) {
                queueBoss(st, i * 350, () =>
                    bossHitPlayer(dmg, form.name + "의 강공! (" + (i + 1) + "/3)"));
            }
        }
    } else if (form.id === "order") {
        const m = d ? 1.3 : 1;
        const tryLock = (dealt, chance) => {
            if (dealt > 0 && Math.random() < chance) orderLock(boss);
        };
        if (!heavy) {
            tryLock(bossHitPlayer(A * m, label), 0.2);
        } else {
            tryLock(bossHitPlayer(A * 1.2 * m, label), 0.3);
            queueBoss(st, 600, () => {
                showBossShockwave();
                tryLock(bossHitPlayer(A * 0.5 * m, "질서의 충격파!"), 0.15);
            });
        }
    } else if (form.id === "perfect") {
        if (Math.random() < 0.75) {
            bossHitPlayer(A * (heavy ? 1.7 : 1.3), label);
        } else {
            message.innerText = form.name + "의 " + (heavy ? "강공" : "공격") + "이 빗나갔습니다!";
        }
    } else if (form.id === "doubt") {
        const dealt = bossHitPlayer(A * (heavy ? 1.5 : 1), label);
        if (dealt > 0) doubtHeal(boss, dealt * (d ? 2 : 1));
    }
}

const FORM_PASSIVE_TEXT = {
    fore: boss => "변환 후 첫 공격 방어 " +
        (boss.bs.guardReady ? "<b>[방어 대기 중]</b>" : "[소모됨]") +
        (isDesperate(boss) ? " · 방어 후 반격" : ""),
    order: () => "공격에 맞으면 행동 불가 가능, 행동 불가 시 마지막 피해 회복",
    perfect: boss => "모든 피해 " + (isDesperate(boss) ? 75 : 30) + "% 회피",
    doubt: boss => "준 피해만큼 다른 형태가 회복" + (isDesperate(boss) ? " (x2)" : "")
};

function updateImpossibleBoss(boss, delta) {
    const st = boss.bs;
    impDefTick(delta);
    st.t += delta;
    updateTelegraph(boss, delta);
    if (gameOver) return;
    runBossQueue(st);
    if (gameOver) return;

    // 본체: 형태가 모두 소멸한 뒤에만 행동한다.
    // 3.75초마다 공격력만큼 공격(주기 -25%, 대기 0.5초), 3회 공격 후 다음 행동은 저주
    if (st.formless && !boss.telegraph) {
        if (st.bodyClock >= 3250) {
            st.bodyClock = 0;
            startTelegraph(boss, 500, () => {
                if (st.bodyCount >= 3) {
                    st.bodyCount = 0;
                    incomingDamageBonus += 0.5;
                    message.innerText = "☠ 저주! 이번 전투 동안 받는 피해가 " +
                        Math.round(incomingDamageBonus * 100) + "% 증가했습니다!";
                } else {
                    st.bodyCount++;
                    bossHitPlayer(boss.attackPower, "불가능의 사고와 실현의 공격!");
                }
            }, "body");
        } else {
            st.bodyClock += delta;
        }
    }

    if (!st.formless) {
        // 1초마다 변환 판정: 확률 = 1 / 남은 형태 수
        st.clock += delta;
        if (st.clock >= 1000) {
            st.clock -= 1000;
            const options = usableForms(boss).filter(x => x.i !== st.current);
            if (options.length > 0 &&
                Math.random() < 1 / usableForms(boss).length) {
                transformImpossible(boss,
                    options[Math.floor(Math.random() * options.length)].i);
            }
        }

        // 형태 공격은 변환과 무관하게 4초 주기 (직전 1초 예고)
        if (!boss.telegraph) {
            if (st.attackClock >= 3000) {
                st.attackClock = 0;
                startTelegraph(boss, 1000, () => formAttack(boss), "form");
            } else {
                st.attackClock += delta;
            }
        }
    }

    syncGuardShield(boss);
    updateImpossibleFx(boss);

    const cap = impossibleCap(boss);
    const lines = st.forms.map((f, i) =>
        "<span style='color:" + f.color + "'>" +
        (!st.formless && i === st.current ? "▶" : "") + f.name + "</span> " +
        fmt(f.stored) + "/" + fmt(cap) +
        (f.banned ? " ✖소멸" : "") +
        (!f.banned && !st.formless && i === st.current && isDesperate(boss) ? " 🔥발악" : ""));
    const cur = st.forms[st.current];
    setBossHud(
        "<strong>불가능의 사고와 실현</strong> · " +
        (!st.formless ? "본체는 형태가 모두 소멸하면 행동" :
            "본체 " + (st.bodyCount >= 3 ? "다음은 <span style='color:#ff6b6b'>저주</span>" : "공격 " + st.bodyCount + "/3")) +
        " · 받는 피해 +" + Math.round(incomingDamageBonus * 100) + "%" +
        "<br>" + lines.join(" · ") +
        (st.formless
            ? "<br><span style='color:#69edb3'>형태 없음: 직접 공격 가능!</span>"
            : "<br><span style='color:" + cur.color + "'>" + cur.name + "</span>: " +
              FORM_PASSIVE_TEXT[cur.id](boss) +
              " · 다음 변환 판정 " + Math.max(0, (1000 - st.clock) / 1000).toFixed(1) + "초"));
}
