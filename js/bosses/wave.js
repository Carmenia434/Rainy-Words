// ====================================
// js/bosses/wave.js — 보스: 침몰한 결핍의 파도
// ====================================

// ====================================
// 침몰한 결핍의 파도
// ====================================
// 턴제 개념을 실시간으로 옮긴 보스. 보스의 5번째 행동마다 기믹을 쓴다.
// 플레이어의 행동: 공격(보스 단어 입력) / 방어(방어 단어 입력) / 정지(아무것도 입력하지 않음)

const WAVE_FORMS = {
    red:    { name: "빨강", icon: "🔴", color: "#ff4d4d", glow: "0 0 10px #ff2a2a, 0 0 26px #b00000" },
    blue:   { name: "파랑", icon: "🔵", color: "#4aa3ff", glow: "0 0 10px #2a7fff, 0 0 26px #0a4aa8" },
    yellow: { name: "노랑", icon: "🟡", color: "#ffe14d", glow: "0 0 10px #ffc400, 0 0 26px #a87c00" }
};

const WAVE_FORM_KEYS = ["red", "blue", "yellow"];

const WAVE_THRESHOLDS = [0.7, 0.4, 0.2];

   // 체력 70% / 40% / 20%에서 형태 변환
const WAVE_GAP = 2600;

                     // 행동과 행동 사이 간격(ms)
const WAVE_ACT_LABEL = { attack: "공격", defend: "방어", idle: "정지" };

const WAVE_PATTERN_NAME = { aim: "조준 사격", block: "방어 태세", plant: "무기 꽂기",
                            look: "행동 카피", raise: "무기 치켜들기" };

let waveState = null;

function waveUnit() { return getEnemyAttackPower() * bossBalance("침몰한 결핍의 파도").atk; }

 // '공격력의 1배' = 일반 단어의 공격력

function waveUniqueText() {
    const used = new Set(fallingWords.map(w => w.text));
    if (waveState) waveState.chips.forEach(c => used.add(c.text));
    return randomWord("", 0, used);
}

function wavePick(list) { return list[Math.floor(Math.random() * list.length)]; }

function initWaveBoss(boss) {
    const form = wavePick(WAVE_FORM_KEYS);
    const st = boss.bs = {
        boss, form, usedForms: [form], phase: 0, pendingTransform: false,
        mode: "gap", clock: 0, gapMs: 3000, cur: null, turn: 0,
        lastPattern: null, forcedNext: null,
        stats: { attack: 0, defend: 0, idle: 0 }, lastAction: null,
        win: { hits: 0, defends: 0, moved: false },
        barrier: 0, barrierLimit: 0, bind: null,
        guard: null, guardCounters: 0, reduceMs: 0, bossDefMs: 0,
        weaponLost: false, charm: false, charmTurns: 0, noDef: 0, noAtk: 0,
        defCharge: 0, defMs: 0, chips: [], minions: [], timers: [],
        choice: null, confTimer: null,
        special: null, pending50: false, p50done: false
    };
    waveState = st;
    waveApplyForm(boss);
    waveAddChip("def", "🛡 방어", waveUniqueText(), "left:50%;bottom:10px", waveOnDefend, "def");
}

function waveApplyForm(boss) {
    const f = WAVE_FORMS[boss.bs.form];
    boss.element.style.transition = "color .6s";
    boss.element.style.color = f.color;
    boss.element.style.textShadow = f.glow;
    applyBossBarStyle(boss); // 상단 체력바 색도 형태를 따라감
}

// ---------- 입력용 칩 (방어 / 무기 줍기 / 접근 / 이탈) ----------
function waveAddChip(key, label, text, pos, onType, cls) {
    const el = document.createElement("div");
    el.className = "waveChip " + (cls || "");
    el.style.cssText = pos;
    const l = document.createElement("small");
    l.innerText = label;
    const w = document.createElement("b");
    w.innerText = displayText(text);
    el.appendChild(l);
    el.appendChild(w);
    game.appendChild(el);
    const chip = { key, el, labelEl: l, wordEl: w, text, onType, baseLabel: label };
    waveState.chips.push(chip);
    return chip;
}

function waveRemoveChip(key) {
    const st = waveState;
    if (!st) return;
    st.chips = st.chips.filter(c => {
        if (c.key === key) { c.el.remove(); return false; }
        return true;
    });
}

function waveRerollChip(chip) {
    chip.text = waveUniqueText();
    chip.wordEl.innerText = displayText(chip.text);
}

function waveHandleInput(inputWord) {
    const st = waveState;
    if (!st || !bossActive) return false;
    const chip = st.chips.find(c => c.text === inputWord);
    if (!chip) return false;
    clearTyping();
    st.win.moved = true;
    chip.onType(chip);
    return true;
}

function waveChipPossible(prefix) {
    return !!waveState && waveState.chips.some(c => c.text.startsWith(prefix));
}

function waveOnDefend(chip) {
    const st = waveState;
    waveRerollChip(chip);
    if (st.noDef > 0) {
        message.innerText = "🔒 주문에 걸려 방어할 수 없습니다!";
        return;
    }
    st.defCharge = 1;
    st.defMs = 4000;
    st.win.defends++;
    message.innerText = "🛡 방어 자세! 4초 동안 다음 피해 1회를 막습니다.";
    waveUpdateDefChip();
}

function waveUpdateDefChip() {
    const st = waveState;
    const chip = st && st.chips.find(c => c.key === "def");
    if (!chip) return;
    chip.el.classList.toggle("on", st.defCharge > 0);
    chip.el.classList.toggle("locked", st.noDef > 0);
    chip.labelEl.innerText = st.noDef > 0 ? "🔒 방어 불가"
        : st.defCharge > 0 ? "🛡 방어 중 " + (Math.max(0, st.defMs) / 1000).toFixed(1) : "🛡 방어";
}

function waveOnPick(chip) {
    const st = waveState;
    st.weaponLost = false;
    waveRemoveChip("pick");
    message.innerText = "🗡 무기를 다시 집었습니다! (행동 1회 소모)";
}

function waveOnChoice(chip) {
    const st = waveState;
    if (!st.choice) return;
    st.choice[chip.key]++;
    waveRerollChip(chip);
    chip.labelEl.innerText = chip.baseLabel + " ×" + st.choice[chip.key];
    // 접근하면 보스 단어가 5%씩 커지고, 이탈하면 5%씩 작아진다
    const boss = st.boss;
    const scale = Math.max(0.3, 1 + 0.05 * (st.choice.in - st.choice.out));
    boss.element.style.fontSize = (st.baseFont * scale) + "px";
}

// 형태 변환 중에는 보스 단어(이번/다음)를 가린다
function waveHideBossWord(boss) {
    boss.nameElement.innerText = "???";
    boss.element.children[0].innerText = "???";
}

function waveRestoreBossWord(boss) {
    boss.element.style.fontSize = "";
    boss.nameElement.innerText = displayText(boss.text);
    refreshWordLabel(boss);
}

// ---------- 피해 / 상태 ----------
function waveHit(boss, units, text, pierce = false) {
    const st = boss.bs;
    if (gameOver) return 0;
    if (!pierce && st.defCharge > 0) {
        st.defCharge = 0;
        st.defMs = 0;
        waveUpdateDefChip();
        showDamagePopup("🛡 방어!", "block");
        message.innerText = "🛡 방어로 공격을 막았습니다!";
        return 0;
    }
    const dealt = bossHitPlayer(waveUnit() * units, text);
    if (dealt > 0 && st.charm) {
        st.charm = false;
        st.charmTurns = 0;
        message.innerText += " (매혹이 풀렸습니다)";
    }
    return dealt;
}

// 원거리 우선: 아군 병사가 있으면 아군을 먼저 노린다
function waveRangedHit(boss, units) {
    const ally = allies.find(a => !a.disabled);
    if (!ally) { waveHit(boss, units, "🏹 원거리 사격!"); return; }
    const dmg = waveUnit() * units;
    ally.hp = Math.max(0, ally.hp - dmg);
    const pop = document.createElement("div");
    pop.className = "damagePopup";
    pop.style.left = ally.x + "px";
    pop.style.bottom = "100px";
    pop.style.fontSize = "22px";
    pop.innerText = "-" + fmt(dmg);
    game.appendChild(pop);
    setTimeout(() => pop.remove(), 900);
    message.innerText = "🏹 원거리 사격! 아군 병사가 대신 맞았습니다.";
    if (ally.hp <= 0) {
        ally.disabled = true;
        ally.progress = 0;
        ally.text = pickAllyText();
    }
    updateAllyDisplay(ally);
}

function waveConfuse(ms) {
    const st = waveState;
    if (!st) return;
    jamoMode = true;
    refreshAllWordText();
    clearTimeout(st.confTimer);
    st.confTimer = setTimeout(() => {
        if (waveState === st) { jamoMode = false; refreshAllWordText(); }
    }, ms);
}

function waveLater(st, ms, fn) { st.timers.push({ left: ms, fn }); }

function waveAddBarrier(boss, n) {
    boss.bs.barrier += n;
    waveSyncBarrier(boss);
}

function waveSyncBarrier(boss) {
    const st = boss.bs;
    boss.element.classList.toggle("wave-barrier", st.barrier > 0);
    if (st.barrier <= 0) {
        st.barrier = 0;
        st.barrierLimit = 0;
        if (st.bind) {
            st.bind = null;
            message.innerText = "🔓 보호막이 깨져 속박이 풀렸습니다!";
        }
    }
}

function waveMostAction(st) {
    const s = st.stats;
    if (s.attack + s.defend + s.idle === 0) return "attack";
    if (s.attack >= s.defend && s.attack >= s.idle) return "attack";
    return s.defend >= s.idle ? "defend" : "idle";
}

// 공격 입력 직전 처리. 반환: { result } (피해 없이 종료) 또는 { damage }
function waveBeforeDamage(boss, damage, direct) {
    const st = boss.bs;
    if (direct) {
        if (st.charm) return { result: { alive: true, damage: 0, waveNoAttack: true,
            waveMsg: "💞 매혹 상태! 보스를 공격할 수 없습니다. (피해를 받으면 풀립니다)" } };
        if (st.weaponLost) return { result: { alive: true, damage: 0, waveNoAttack: true,
            waveMsg: "🗡 무기를 잃어 공격할 수 없습니다! '무기 줍기' 단어를 입력하세요." } };
        if (st.noAtk > 0) return { result: { alive: true, damage: 0, waveNoAttack: true,
            waveMsg: "🔇 주문에 걸려 공격할 수 없습니다! (방어만 가능)" } };
        st.win.hits++;
        if (st.guard === "counter" && st.guardCounters < 2) {
            st.guardCounters++;
            waveHit(boss, 1, "⚔ 반격!");
        }
    }
    if (st.barrier > 0) {
        if (!direct) {
            // 추가 공격 1회당 보호막 1 제거
            st.barrier--;
            waveSyncBarrier(boss);
            showDamagePopup("🛡 -1", "block");
            return { result: { alive: true, damage: 0, protected: true, immune: true } };
        }
        st.barrier--;
        waveSyncBarrier(boss);
        return { result: { alive: true, damage: 0, waveMsg: st.barrier > 0
            ? "🛡 보호막이 공격을 막았습니다! (남은 " + st.barrier + ")" : "💥 보호막이 깨졌습니다!" } };
    }
    // 체력 50% 고정 패턴: 체력은 줄지 않고 추가 체력만 깎인다
    if (st.special) {
        const sp = st.special;
        if (sp.stage !== "clones") {
            if (!direct) return { result: { alive: true, damage: 0, protected: true, immune: true } };
            return { result: { alive: true, damage: 0, waveMsg: "✨ 기운이 보스를 감싸 피해를 줄 수 없습니다!" } };
        }
        if (direct && sp.pending) waveSpecialPenalty(boss);
        let dmg = damage;
        if (direct && sp.buff > 0) dmg += sp.buff * 4; // 대적 1당 추가 체력 4 추가 제거
        const applied = Math.min(sp.extra, dmg);
        sp.extra -= applied;
        playerDealtLog += applied;
        if (direct) rerollWord(boss);
        if (sp.extra <= 0) waveEndSpecial(boss);
        return { result: { alive: true, damage: applied } };
    }
    if (st.guard === "half") damage *= 0.5;
    if (st.reduceMs > 0) damage *= 0.7;
    if (st.bossDefMs > 0) damage *= 0.5;
    // 체력 50% 아래로 내려가는 피해는 막고 50%로 고정한다 (이후 고정 패턴 시작)
    if (!st.p50done) {
        const lock = boss.maxHp * 0.5;
        if (boss.hp - damage <= lock) {
            damage = Math.max(0, boss.hp - lock);
            st.pending50 = true;
        }
    }
    return { damage };
}

// ---------- 행동(턴) 정의 ----------
const WAVE_ACTS = {
    aim(boss) {
        const st = boss.bs, f = st.form;
        const hint = { red: "🔴 1회 공격", blue: "🔵 2회 연속 공격",
                       yellow: "🟡 1회 공격 · 원거리 우선(아군 병사를 먼저 노림)" }[f];
        return { dur: 2400, ring: true, text: "무기를 조준하며 공격을 준비했습니다.", hint: hint + " — 방어 단어로 막으세요",
            resolve() {
                if (f === "yellow") waveRangedHit(boss, 1); else waveHit(boss, 1, "🎯 조준 사격!");
                if (f === "blue") waveLater(st, 450, () => waveHit(boss, 1, "🎯 두 번째 사격!"));
            } };
    },
    block(boss) {
        const st = boss.bs, f = st.form;
        const type = { red: "stun", blue: "half", yellow: "counter" }[f];
        const hint = { red: "🔴 방어하지 않으면 기절(입력 불가 2초) — 방어 단어를 입력하세요",
                       blue: "🔵 보스가 받는 피해 -50%",
                       yellow: "🟡 반격 — 공격하면 반격당함(최대 2회)" }[f];
        return { dur: 3000, ring: false, text: "무기로 제 앞을 막고 있습니다.", hint,
            start() { st.guard = type; st.guardCounters = 0; boss.element.classList.add("wave-guard"); },
            resolve() {
                st.guard = null;
                boss.element.classList.remove("wave-guard");
                if (type !== "stun") return;
                if (st.defCharge > 0) {
                    st.defCharge = 0; st.defMs = 0;
                    showDamagePopup("🛡 방어!", "block");
                    message.innerText = "🛡 방어로 기절을 막았습니다!";
                } else {
                    clearTyping(); lockTyping(2000); hammerShake(); showLockText();
                    message.innerText = "💫 기절! 2초간 입력할 수 없습니다.";
                }
            } };
    },
    plant(boss) {
        const st = boss.bs;
        return { dur: 1800, ring: false, text: "무기를 땅에 꽃았습니다.",
            hint: "모두 무기를 놓쳤습니다! '무기 줍기' 단어를 입력해야 다시 공격할 수 있습니다.",
            start() {
                if (st.weaponLost) return;
                st.weaponLost = true;
                waveAddChip("pick", "🗡 무기 줍기", waveUniqueText(), "left:84%;bottom:10px", waveOnPick, "pick");
            },
            resolve() {} };
    },
    look(boss) {
        const st = boss.bs, f = st.form;
        const copy = f === "yellow" ? (st.lastAction || "attack") : waveMostAction(st);
        const label = WAVE_ACT_LABEL[copy];
        return { dur: 2400, ring: copy === "attack", text: "당신들을 둘러봅니다.",
            hint: (f === "yellow" ? "🟡 직전" : "가장 많이 한") + " 행동 「" + label + "」을 따라 합니다" +
                  (copy === "attack" ? " — 방어하세요" : ""),
            resolve() {
                if (copy === "attack") waveHit(boss, 1, "🪞 공격을 따라 했습니다!");
                else if (copy === "defend") {
                    st.bossDefMs = 4000;
                    message.innerText = "🪞 방어를 따라 했습니다! 4초간 보스가 받는 피해 -50%";
                } else message.innerText = "🪞 정지를 따라 했습니다. 아무 일도 일어나지 않았습니다.";
            } };
    },
    raise(boss) {
        const st = boss.bs, f = st.form;
        const hint = { red: "🔴 보호막 6 (6번 공격해야 파괴)", blue: "🔵 잠시 동안(약 6초) 보스가 받는 피해 -30%",
                       yellow: "🟡 보호막 3" }[f];
        return { dur: 1800, ring: false, text: "무기를 하늘로 치켜세웁니다.", hint,
            resolve() {
                if (f === "red") waveAddBarrier(boss, 6);
                else if (f === "blue") { st.reduceMs = 6500; message.innerText = "보스가 받는 피해가 줄어듭니다! (-30%)"; }
                else waveAddBarrier(boss, 3);
            } };
    },
    // ----- 기믹 (보스의 5번째 행동마다) -----
    step(boss) {
        const st = boss.bs, f = st.form;
        const text = { red: "뒤로 한 걸음 빠지더니 앞으로 빠르게 돌진해 당신을 잡아냅니다.",
            blue: "뒤로 한 걸음 빠지더니 손을 튕기고 다른 영혼이 등장합니다.",
            yellow: "뒤로 한 걸음 빠지더니 무기를 앞에서 내리찍는 포즈를 취하며 무언가 중얼거립니다." }[f];
        const hint = { red: "🔴 보호막 7 + 속박 — 보호막이 깨질 때까지 부상이 커집니다(0,1,1,2,2…)",
            blue: "🔵 영혼 3마리 소환 — 2행동 동안 정지한 뒤 공격력의 1배로 공격합니다. 처치하세요",
            yellow: "🟡 보호막 4~6 — 제한 시간 안에 깨지 못하면 공격력의 2배 피해" }[f];
        return { dur: 2200, ring: false, gimmick: true, text, hint,
            resolve() {
                if (f === "red") {
                    st.barrier = Math.max(st.barrier, 7);
                    st.bind = { t: 0, i: 0 };
                    waveSyncBarrier(boss);
                    message.innerText = "🩸 속박당했습니다! 보호막 7을 깨세요.";
                } else if (f === "blue") {
                    waveSpawnSouls(boss);
                } else {
                    const n = 4 + Math.floor(Math.random() * 3);
                    st.barrier = Math.max(st.barrier, n);
                    st.barrierLimit = n * 2000;
                    waveSyncBarrier(boss);
                    message.innerText = "보호막 " + n + "! " + (n * 2) + "초 안에 깨세요.";
                }
            } };
    },
    fog(boss) {
        const st = boss.bs, f = st.form;
        const sight = { red: "공격을 준비하고 있는 그의 모습이 보입니다. 모두가 빨리 공격해야 합니다.",
            blue: "의문스러운 형태를 보이는 그의 모습이 보입니다.",
            yellow: "무기를 만지작거리는 그의 모습이 보입니다." }[f];
        const hint = { red: "🔴 공격하지 않으면 공격력의 1배 피해",
            blue: "🔵 방어하지 않으면 정신 공격(단어가 자모로 분리, 5초)",
            yellow: "🟡 정지하지 않으면 매혹(공격 불가 · 피해를 받으면 해제, 3행동 유지 시 공격력의 1배 피해 + 정신 공격)" }[f];
        return { dur: 3200, ring: false, gimmick: true,
            text: "휘파람을 불더니 안개가 내려앉습니다. 당신의 눈 앞에는 " + sight, hint,
            start() {
                document.getElementById("waveFog").style.display = "block";
                st.forcedNext = wavePickPattern(st);
            },
            resolve() {
                document.getElementById("waveFog").style.display = "none";
                if (f === "red") {
                    if (st.win.hits > 0) message.innerText = "안개 속에서 먼저 공격해 위기를 넘겼습니다!";
                    else waveHit(boss, 1, "🌫 공격하지 않아 일격을 맞았습니다!");
                } else if (f === "blue") {
                    if (st.win.defends > 0 || st.defCharge > 0) message.innerText = "안개 속에서 방어해 정신 공격을 막았습니다!";
                    else { waveConfuse(5000); message.innerText = "🌀 정신 공격! 단어가 흐트러집니다."; }
                } else {
                    if (st.win.moved) {
                        st.charm = true; st.charmTurns = 0;
                        message.innerText = "💞 매혹당했습니다! 피해를 받기 전까지 공격할 수 없습니다.";
                    } else message.innerText = "가만히 있어 매혹을 피했습니다!";
                }
            } };
    },
    spell(boss) {
        const st = boss.bs, f = st.form;
        const hint = { red: "🔴 보스의 2행동 동안 공격만 가능 (방어 불가)", blue: "🔵 보스의 2행동 동안 방어만 가능 (공격 불가)",
                       yellow: "🟡 강제 정지 (약 4.5초 입력 불가)" }[f];
        return { dur: 1800, ring: false, gimmick: true, text: "이상한 주문을 읊습니다.", hint,
            start() {
                if (f === "red") st.noDef = 2;
                else if (f === "blue") st.noAtk = 2;
                else { clearTyping(); lockTyping(4500); hammerShake(); showLockText(); }
            },
            resolve() {} };
    }
};

function wavePickPattern(st) {
    const pool = ["aim", "block", "plant", "look", "raise"]
        .filter(k => k !== st.lastPattern && !(k === "plant" && st.weaponLost));
    return wavePick(pool);
}

function waveSpawnSouls(boss) {
    const st = boss.bs;
    const used = new Set(fallingWords.map(w => w.text));
    const W = game.clientWidth;
    [[W * 0.2, 335], [W * 0.5, 360], [W * 0.8, 335]].forEach(([x, y]) => {
        const m = createCommanderMinion("soul", "영혼 · 정지 2행동", x, y, used);
        m.waveMinion = true;
        m.maxHp = m.hp = Math.ceil(getBaseWordHP() * 1.5);
        m.attackPower = waveUnit();
        m.waitTurns = 2;
        m.waveClock = 0;
        updateWordHealth(m);
        st.minions.push(m);
    });
    message.innerText = "👻 영혼 3마리가 나타났습니다! 2행동 뒤 공격을 시작합니다.";
}

function waveUpdateMinions(boss, delta) {
    const st = boss.bs;
    st.minions = st.minions.filter(m => fallingWords.includes(m));
    for (const m of st.minions) {
        updateTelegraph(m, delta);
        if (m.waitTurns > 0) continue;
        m.waveClock += delta;
        if (!m.telegraph && m.waveClock >= 3600) {
            startTelegraph(m, 1200, () => {
                m.waveClock = 0;
                waveHit(boss, 1, "👻 영혼의 공격!");
            });
        }
    }
}

// ---------- 체력 50% 고정 패턴 ----------
// 종료되기 전까지 보스 체력은 줄지 않는다. 50% 아래로 내려가는 피해는 막고 체력을 50%로 고정한다.
function waveStartSpecial(boss) {
    const st = boss.bs;
    st.pending50 = false;
    // 진행 중이던 행동 중단
    if (boss.telegraph) cancelTelegraph(boss);
    document.getElementById("waveFog").style.display = "none";
    st.guard = null;
    boss.element.classList.remove("wave-guard");
    st.cur = null;
    st.mode = "gap";
    st.forcedNext = null;
    // 걸려 있던 보호막/속박/상태 이상/영혼 정리
    st.barrier = 0;
    waveSyncBarrier(boss);
    st.noAtk = 0;
    st.charm = false;
    st.charmTurns = 0;
    st.minions.forEach(m => { const i = fallingWords.indexOf(m); if (i >= 0) removeWord(i); });
    st.minions = [];
    boss.hp = boss.maxHp * 0.5;
    updateWordHealth(boss);
    st.special = { stage: "gather", clock: 0, extra: 0, clones: [], pending: null, buff: 0, wait: 0 };
    showBossShockwave();
    waveShowBanner({ text: "기운을 모으고 있습니다.",
        hint: "체력이 50%로 고정됩니다. 이번 행동 동안 보스는 쉽니다 (피해를 줄 수 없음)" });
    message.innerText = "기운을 모으고 있습니다.";
}

function waveSpecialPenalty(boss) {
    const sp = boss.bs.special;
    const c = sp.pending;
    if (!c) return;
    cancelTelegraph(c);
    setWordLabel(c, "분신");
    sp.pending = null;
    sp.wait = 0;
    message.innerText = "💢 잘못된 단어! 분신이 즉시 2회 공격합니다!";
    waveHit(boss, 1, "🗡 분신의 공격!");
    if (!gameOver) waveLater(boss.bs, 300, () => waveHit(boss, 1, "🗡 분신의 두 번째 공격!"));
}

// 분신 단어 입력
function waveClonePoke(word, direct) {
    const st = waveState;
    if (!st || !st.special || st.special.stage !== "clones" || !direct)
        return { alive: true, damage: 0, protected: true, immune: true };
    const sp = st.special;
    if (sp.pending === word) {
        cancelTelegraph(word);
        setWordLabel(word, "분신");
        sp.pending = null;
        sp.wait = 0;
        sp.buff++;
        rerollWord(word);
        showDamagePopup("⚔ 대적 +" + 1, "heal");
        return { alive: true, damage: 0, waveMsg: "⚔ 공격을 끊었습니다! '대적' " + sp.buff + "중첩" };
    }
    if (sp.pending) {
        rerollWord(word);
        waveSpecialPenalty(st.boss);
        return { alive: true, damage: 0, waveNoAttack: true, waveMsg: "💢 공격하지 않는 분신을 입력했습니다!" };
    }
    return { alive: true, damage: 0, waveNoAttack: true, waveMsg: "분신은 아직 공격을 준비하지 않았습니다." };
}

function waveEndSpecial(boss) {
    const st = boss.bs, sp = st.special;
    sp.clones.forEach(c => { const i = fallingWords.indexOf(c); if (i >= 0) removeWord(i); });
    st.special = null;
    st.p50done = true;
    st.mode = "gap";
    st.clock = 0;
    st.gapMs = WAVE_GAP;
    document.getElementById("waveBanner").style.display = "none";
    boss.element.classList.remove("wave-extra");
    message.innerText = "✨ 추가 체력을 모두 제거했습니다! 분신이 사라집니다.";
}

function waveUpdateSpecial(boss, delta) {
    const st = boss.bs, sp = st.special;
    sp.clock += delta;
    if (sp.stage === "gather") {
        if (sp.clock >= 2400) {
            sp.stage = "release";
            sp.clock = 0;
            waveShowBanner({ text: "기운을 강하게 내보냅니다.", hint: "방어를 무시하는 공격력의 1배 공격이 옵니다 (방어 불가)" });
            message.innerText = "기운을 강하게 내보냅니다!";
            startTelegraph(boss, 2200, () => {});
        }
    } else if (sp.stage === "release") {
        if (sp.clock >= 2200) {
            if (boss.telegraph) cancelTelegraph(boss);
            waveHit(boss, 1, "🌊 기운 방출!", true);
            if (gameOver) return;
            sp.stage = "clones";
            sp.clock = 0;
            sp.wait = 0;
            sp.extra = boss.hp;
            const used = new Set(fallingWords.map(w => w.text));
            const W = game.clientWidth;
            [W * 0.18, W * 0.82].forEach(x => {
                const c = createCommanderMinion("clone", "분신", x, 200, used);
                c.waveClone = true;
                sp.clones.push(c);
            });
            boss.element.classList.add("wave-extra");
            waveShowBanner({ text: "기운이 그를 맴돕니다. 쉽게 쓰러지지 않을 것 같습니다. 무기를 든 분신이 2명 나타납니다.",
                hint: "추가 체력을 모두 제거하세요. 공격 표시가 뜬 분신의 단어를 입력하면 막고 '대적' 획득, 다른 단어를 입력하면 분신이 2회 공격합니다" });
            message.innerText = "무기를 든 분신이 2명 나타났습니다!";
        }
    } else {
        for (const c of sp.clones) updateTelegraph(c, delta);
        if (!sp.pending) {
            sp.wait += delta;
            if (sp.wait >= 2400) {
                const c = wavePick(sp.clones);
                sp.pending = c;
                setWordLabel(c, "⚠ 공격!");
                startTelegraph(c, 2000, () => {
                    if (sp.pending !== c) return;
                    sp.pending = null;
                    sp.wait = 0;
                    setWordLabel(c, "분신");
                    waveHit(boss, 1, "🗡 분신의 공격!");
                });
            }
        }
    }
}

// ---------- 형태 변환 ----------
function waveStartTransform(boss) {
    const st = boss.bs;
    st.phase++;
    let next;
    if (st.phase === 2) {
        const unused = WAVE_FORM_KEYS.filter(k => !st.usedForms.includes(k));
        next = unused.length ? wavePick(unused) : wavePick(WAVE_FORM_KEYS.filter(k => k !== st.form));
    } else {
        next = wavePick(WAVE_FORM_KEYS.filter(k => k !== st.form));
    }
    st.form = next;
    if (!st.usedForms.includes(next)) st.usedForms.push(next);
    waveApplyForm(boss);
    showBossShockwave();
    const f = WAVE_FORMS[next];
    const rule = { red: "🔴 내부 안전 — '접근'을 더 많이 입력하세요 (실패 시 공격력의 2배 피해)",
        blue: "🔵 외부 안전 — '이탈'을 더 많이 입력하세요 (실패 시 공격력의 2배 피해)",
        yellow: "🟡 접근·이탈 입력 수의 차이만큼(최대 3회) 공격력의 1배로 공격 — 수를 맞추세요" }[next];
    st.choice = { in: 0, out: 0 };
    st.baseFont = parseFloat(getComputedStyle(boss.element).fontSize) || 44;
    waveHideBossWord(boss);
    waveAddChip("in", "➡ 접근", waveUniqueText(), "left:16%;top:150px", waveOnChoice, "in");
    waveAddChip("out", "⬅ 이탈", waveUniqueText(), "left:84%;top:150px", waveOnChoice, "out");
    st.mode = "act";
    st.clock = 0;
    st.win = { hits: 0, defends: 0, moved: false };
    st.cur = { transform: true, dur: 4200, ring: true,
        text: "형태가 " + f.name + "으로 변합니다! 보스에게 접근하거나 떨어지세요.", hint: rule,
        resolve() {
            if (!st.choice) return;
            const a = st.choice.in, b = st.choice.out;
            st.choice = null;
            waveRestoreBossWord(boss);
            waveRemoveChip("in");
            waveRemoveChip("out");
            if (next === "red") {
                if (a > b) message.innerText = "접근해 파도를 피했습니다!";
                else waveHit(boss, 2, "🌊 파도가 덮쳤습니다!");
            } else if (next === "blue") {
                if (b > a) message.innerText = "떨어져서 파도를 피했습니다!";
                else waveHit(boss, 2, "🌊 파도가 덮쳤습니다!");
            } else {
                const n = Math.min(3, Math.abs(a - b));
                if (n === 0) message.innerText = "균형을 맞춰 파도를 피했습니다!";
                for (let i = 0; i < n; i++) waveLater(st, i * 350, () => waveHit(boss, 1, "🌊 파도의 일격!"));
            }
        } };
    waveShowBanner(st.cur);
    startTelegraph(boss, st.cur.dur, () => {});
    message.innerText = st.cur.text;
}

// ---------- 턴 진행 ----------
function waveShowBanner(cur) {
    const st = waveState;
    const f = WAVE_FORMS[st.form];
    const b = document.getElementById("waveBanner");
    b.style.borderColor = f.color;
    b.style.color = "#fff";
    b.innerHTML = (cur.gimmick ? "<span style='color:" + f.color + "'>【기믹】</span> " : "") +
        cur.text + "<br><small style='color:" + f.color + "'>" + cur.hint + "</small>";
    b.style.display = "block";
}

function waveStartTurn(boss) {
    const st = boss.bs;
    if (st.pendingTransform) {
        st.pendingTransform = false;
        waveStartTransform(boss);
        return;
    }
    st.turn++;
    if (st.noDef > 0) st.noDef--;
    if (st.noAtk > 0) st.noAtk--;
    st.minions.forEach(m => {
        if (m.waitTurns > 0) {
            m.waitTurns--;
            setWordLabel(m, m.waitTurns > 0 ? "영혼 · 정지 " + m.waitTurns + "행동" : "영혼");
        }
    });
    if (st.charm && ++st.charmTurns >= 3) {
        waveHit(boss, 1, "💞 매혹의 대가!", true);
        waveConfuse(5000);
        st.charm = false;
        st.charmTurns = 0;
        if (gameOver) return;
    }
    let key;
    if (st.turn % 5 === 0) key = wavePick(["step", "fog", "spell"]);
    else {
        key = st.forcedNext || wavePickPattern(st);
        st.forcedNext = null;
        st.lastPattern = key;
    }
    const cur = WAVE_ACTS[key](boss);
    cur.key = key;
    st.cur = cur;
    st.mode = "act";
    st.clock = 0;
    st.win = { hits: 0, defends: 0, moved: false };
    if (cur.start) cur.start();
    if (cur.ring) startTelegraph(boss, cur.dur, () => {});
    waveShowBanner(cur);
    message.innerText = cur.text;
}

function waveEndAct(boss) {
    const st = boss.bs, cur = st.cur;
    cur.resolve();
    if (boss.telegraph) cancelTelegraph(boss);
    document.getElementById("waveBanner").style.display = "none";
    if (!cur.transform) {
        const w = st.win;
        const action = w.hits > 0 ? "attack" : (w.defends > 0 ? "defend" : "idle");
        st.stats[action]++;
        st.lastAction = action;
    }
    st.cur = null;
    st.mode = "gap";
    st.clock = 0;
    st.gapMs = cur.transform ? 3000 : WAVE_GAP;
}

function waveTickEffects(boss, delta) {
    const st = boss.bs;
    st.timers = st.timers.filter(t => {
        t.left -= delta;
        if (t.left <= 0) { if (!gameOver) t.fn(); return false; }
        return true;
    });
    if (gameOver) return;
    if (st.bind) {
        st.bind.t += delta;
        if (st.bind.t >= 2500) {
            st.bind.t = 0;
            const dmg = Math.ceil(st.bind.i++ / 2);
            if (dmg > 0) waveHit(boss, dmg, "🩸 속박 부상!", true);
            else message.innerText = "🩸 속박 중! 보호막을 깨세요.";
        }
    }
    if (gameOver) return;
    if (st.barrierLimit > 0 && st.barrier > 0) {
        st.barrierLimit -= delta;
        if (st.barrierLimit <= 0) {
            st.barrier = 0;
            waveSyncBarrier(boss);
            waveHit(boss, 2, "💥 보호막을 깨지 못했습니다! 전체 공격!");
        }
    }
    if (st.defCharge > 0) {
        st.defMs -= delta;
        if (st.defMs <= 0) st.defCharge = 0;
    }
    if (st.reduceMs > 0) st.reduceMs -= delta;
    if (st.bossDefMs > 0) st.bossDefMs -= delta;
    waveUpdateDefChip();
}

function updateWaveBoss(boss, delta) {
    const st = boss.bs;
    if (gameOver) return;
    updateTelegraph(boss, delta);
    if (st.phase < 3 && !st.pendingTransform &&
        boss.hp / boss.maxHp <= WAVE_THRESHOLDS[st.phase]) {
        st.pendingTransform = true;
    }
    waveTickEffects(boss, delta);
    waveUpdateMinions(boss, delta);
    if (gameOver) return;

    if (st.pending50 && !st.special && !(st.cur && st.cur.transform)) waveStartSpecial(boss);
    if (st.special) {
        waveUpdateSpecial(boss, delta);
        if (!gameOver) waveHud(boss);
        return;
    }

    st.clock += delta;
    if (st.mode === "gap") {
        if (st.clock >= st.gapMs) waveStartTurn(boss);
    } else if (st.cur) {
        if (typing.value.length > 0 || isComposingKorean) st.win.moved = true;
        if (st.cur.transform) waveHideBossWord(boss);
        if (st.clock >= st.cur.dur) waveEndAct(boss);
    }
    if (!gameOver) waveHud(boss);
}

function waveHud(boss) {
    const st = boss.bs, f = WAVE_FORMS[st.form];
    const tags = [];
    if (st.barrier > 0) tags.push("🛡 보호막 " + st.barrier +
        (st.barrierLimit > 0 ? " (" + (st.barrierLimit / 1000).toFixed(1) + "초 내 파괴)" : ""));
    if (st.bind) tags.push("🩸 속박 — 보호막을 깨면 풀림");
    if (st.weaponLost) tags.push("🗡 무기 없음");
    if (st.charm) tags.push("💞 매혹 — 공격 불가");
    if (st.noDef > 0) tags.push("🔒 방어 불가 " + st.noDef + "행동");
    if (st.noAtk > 0) tags.push("🔇 공격 불가 " + st.noAtk + "행동");
    if (st.defCharge > 0) tags.push("🛡 방어 중");
    if (st.reduceMs > 0) tags.push("보스 받는 피해 -30%");
    if (st.bossDefMs > 0) tags.push("보스 방어 태세 -50%");
    if (st.minions.length > 0) tags.push("👻 영혼 " + st.minions.length);
    let line;
    if (st.special) {
        const sp = st.special;
        line = sp.stage === "gather" ? "기운을 모으는 중 — 체력 50% 고정"
            : sp.stage === "release" ? "방어를 무시하는 공격이 다가옵니다!"
            : "추가 체력을 제거하세요" + (sp.pending ? " — ⚠ 공격 표시가 뜬 분신의 단어를 입력!" : "");
        if (sp.stage === "clones") tags.push("✨ 추가 체력 " + Math.ceil(sp.extra));
        if (sp.buff > 0) tags.push("⚔ 대적 " + sp.buff);
    } else if (st.mode === "gap") {
        line = "다음 행동까지 " + Math.max(0, (st.gapMs - st.clock) / 1000).toFixed(1) + "초";
    } else {
        line = st.cur.hint;
    }
    const fogPeek = st.cur && st.cur.key === "fog" && st.forcedNext
        ? "<br>🌫 다음 패턴 예고: <b>" + WAVE_PATTERN_NAME[st.forcedNext] + "</b>" : "";
    const nextForm = st.special ? "" : st.phase < 3 ? " · 다음 형태 변화 체력 " + Math.round(WAVE_THRESHOLDS[st.phase] * 100) + "%" : "";
    const extraTxt = st.special && st.special.extra > 0 ? " (+" + Math.ceil(st.special.extra) + ")" : "";
    document.getElementById("bossBarText").innerText = Math.ceil(boss.hp) + " / " + boss.maxHp + extraTxt;
    boss.hpText.innerText = Math.ceil(boss.hp) + "/" + boss.maxHp + extraTxt;
    setBossHud("<strong>침몰한 결핍의 파도</strong> · 형태 <span style='color:" + f.color + "'>" +
        f.icon + " " + f.name + "</span>" + nextForm +
        "<br>" + line + fogPeek + (tags.length ? "<br>" + tags.join(" · ") : ""));
}

function waveCleanup() {
    const st = waveState;
    if (!st) return;
    clearTimeout(st.confTimer);
    st.chips.forEach(c => c.el.remove());
    document.getElementById("waveFog").style.display = "none";
    document.getElementById("waveBanner").style.display = "none";
    if (st.boss) st.boss.element.classList.remove("wave-guard", "wave-barrier");
    waveState = null;
}
