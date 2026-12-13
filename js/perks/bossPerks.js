// ====================================
// js/perks/bossPerks.js — 보스 보상: 병사/광전사/암살자/방패/편린/불꽃/재/멸화/백업 코어 등
// ====================================

// ====================================
// 보스 공통: 예고 링 / 상태창 / 피해
// ====================================

let playerFlame = 0;

  // 꺼지지 않는 불꽃
let playerAsh = 0;

// 보스 보상 능력: 입력 성공 시 발동 (success = 정확히 입력, hit = 실제 피해 적중)
function onTypeSuccess(target, x, y, hit) {
    if (perks.perfect) perkDodge = Math.min(1, perkDodge + 0.0022);

    if (perks.order) {
        if (!perkOrderFirst) perkOrderFirst = { word: target, x, y };
        else if (perkOrderFirst.word && fallingWords.includes(perkOrderFirst.word)) {
            perkOrderFirst.x = perkOrderFirst.word.x;
            perkOrderFirst.y = perkOrderFirst.word.y;
        }
        if (++perkOrderCount >= 22) {
            perkOrderCount = 0;
            const f = perkOrderFirst;
            perkOrderFirst = null;
            const w = f.word;
            const cx = fallingWords.includes(w) ? w.x : f.x;
            const cy = (fallingWords.includes(w) ? w.y : f.y) +
                (fallingWords.includes(w) ? w.element.offsetHeight / 2 : 10);
            orderHammer(cx, cy);
        }
    }

    playerDealtLog = 0;
    if (perks.doubt && ++perkDoubtCount >= 22) {
        perkDoubtCount = 0;
        const heal = lastAttackDealt * 0.22 * healFactor(); // 22번째 공격이 준 피해의 22%
        if (heal > 0 && hp < maxHp) {
            const before = hp;
            hp = Math.min(maxHp, hp + heal);
            showDamagePopup("+" + fmt(hp - before), "heal");
        }
    }

    if (hit && !target.isWall) {
        if (perks.flame && fallingWords.includes(target)) {
            target.flame = (target.flame || 0) + 1;
            if (target.flame >= 6) {
                target.flame = 0;
                flameBlast(target.x, target.y + target.element.offsetHeight / 2);
            }
            updateFlameBadge(target);
        }
        if (perks.field) {
            addFireField(x, y + 12);
        }
    }
}

function updateFlameBadge(word) {
    let b = word.element.querySelector(".flame-badge");
    if (!word.flame) { if (b) b.remove(); return; }
    if (!b) {
        b = document.createElement("span");
        b.className = "flame-badge";
        word.element.appendChild(b);
    }
    b.innerText = "🔥".repeat(word.flame);
}

function flameBlast(cx, cy) {
    const fx = document.createElement("div");
    fx.className = "ring-pop";
    fx.style.cssText = "left:" + cx + "px;top:" + cy + "px;width:306px;height:306px;" +
        "border:3px solid rgba(255,69,20,.95);box-shadow:0 0 22px rgba(255,69,20,.9);" +
        "background:radial-gradient(circle,rgba(255,110,60,.75),rgba(255,69,20,.45) 60%,rgba(255,69,20,.15));";
    game.appendChild(fx);
    setTimeout(() => fx.remove(), 650);
    fallingWords.slice().forEach(w => {
        if (!canTakeDamage(w, false)) return;
        const wy = w.y + w.element.offsetHeight / 2;
        if (Math.hypot(w.x - cx, wy - cy) <= 153) dealExtraDamage(w, getAttackPower() * 5.3);
    });
}

function addFireField(x, y) {
    const el = document.createElement("div");
    el.className = "fire-field";
    el.style.left = x + "px";
    el.style.top = y + "px";
    el.style.width = el.style.height = "132px";
    game.appendChild(el);
    fireFields.push({ x, y, el, left: 6000, tick: 0 });
}

function spawnPurgatoryGhost(word) {
    const el = document.createElement("div");
    el.className = "purgatory-ghost";
    el.innerText = word.text;
    el.style.left = word.x + "px";
    el.style.top = word.y + "px";
    game.appendChild(el);
    purgatoryGhosts.push({ el, x: word.x, y: word.y, clock: 0 });
}

function updatePurgatory(delta) {
    for (let i = purgatoryGhosts.length - 1; i >= 0; i--) {
        const g = purgatoryGhosts[i];
        g.clock += delta;
        while (g.clock >= 450) {
            g.clock -= 450;
            const gy = g.y + g.el.offsetHeight / 2;
            const targets = fallingWords.filter(w => canTakeDamage(w, false));
            if (targets.length > 0) {
                const t = targets[Math.floor(Math.random() * targets.length)];
                showLinkLine(g.x, gy, t.x, t.y + t.element.offsetHeight / 2);
                dealExtraDamage(t, getAttackPower());
            }
            if (Math.random() < 0.045) {
                g.el.remove();
                purgatoryGhosts.splice(i, 1);
                break;
            }
        }
    }
}

function updateFireFields(delta) {
    for (let i = fireFields.length - 1; i >= 0; i--) {
        const f = fireFields[i];
        f.left -= delta;
        f.tick += delta;
        if (f.tick >= 1000) {
            f.tick -= 1000;
            fallingWords.slice().forEach(w => {
                if (!canTakeDamage(w, false)) return;
                const wy = w.y + w.element.offsetHeight / 2;
                if (Math.hypot(w.x - f.x, wy - f.y) <= 66) dealExtraDamage(w, 6);
            });
        }
        if (f.left <= 0) {
            f.el.remove();
            fireFields.splice(i, 1);
        }
    }
}

function orderHammer(cx, cy) {
    const fx = document.createElement("div");
    fx.className = "hammer-fx";
    fx.style.cssText = "left:" + cx + "px;top:" + cy + "px;width:300px;height:300px;";
    game.appendChild(fx);
    setTimeout(() => fx.remove(), 950);
    hammerShake();
    let n = 0;
    fallingWords.forEach(w => {
        if (w.element.style.display === "none") return;
        const wy = w.y + w.element.offsetHeight / 2;
        if (Math.hypot(w.x - cx, wy - cy) <= 150) {
            w.stunMs = Math.max(w.stunMs || 0, 1000);
            w.element.classList.add("stunned");
            n++;
        }
    });
    message.innerText += " 🔨 질서의 망치! (" + n + "개 행동 불가)";
}

// 예지의 편린: 보호막이 막은 공격을 단어 입력으로 대신 처리
function shieldAutoType() {
    const pool = fallingWords.filter(w => w.element.style.display !== "none" &&
        !w.isWall && canTakeDamage(w, true) &&
        (!bossActive || w.type === "boss" || w.isCommanderMinion));
    const boss = pool.find(w => w.type === "boss");
    const target = bossActive && boss ? boss : pool[Math.floor(Math.random() * pool.length)];
    if (!target) return;
    const idx = fallingWords.indexOf(target);
    const tx = target.x, ty = target.y;
    const tcy = ty + target.element.offsetHeight / 2;
    const attack = getAttackPower() * getTargetBonus(target, -1);
    const dealtBefore = playerDealtLog;
    const result = damageWord(idx, attack, true);
    registerResult(result);
    thornPunish(target);
    message.innerText = "🔰 예지의 편린: 보호막이 깨지며 '" + target.text + "'을(를) 대신 입력했습니다!";
    const hit = result && !(result.protected || result.dodged || result.reflected || result.blocked || result.waveMsg);
    if (hit && !target.isWall) applyAttackExtras(target, tx, ty, attack, tcy);
    if (result && !(result.protected || result.reflected || result.waveNoAttack)) {
        lastAttackDealt = playerDealtLog - dealtBefore;
        onTypeSuccess(target, tx, ty, hit);
    }
    flushRewards();
}

// ====================================
// 아군 병사 (침묵의 지휘관 보상)
// ====================================

const ALLY_RANGE = 140;

       // 공격 범위
const ALLY_COOLDOWN = 3000;

   // 공격 주기(ms)

function pickAllyText() {
    const used = new Set(fallingWords.map(w => w.text));
    allies.forEach(a => used.add(a.text));
    return randomWord("", 0, used);
}

function spawnAllies() {
    const w = game.clientWidth;
    const h = game.clientHeight;
    [60, w - 60].forEach(x => createAlly(x, h - 85));
}

function createAlly(x, y) {
    const element = document.createElement("div");
    element.className = "word ally";
    const label = document.createElement("div");
    label.className = "word-type";
    label.innerText = "아군";
    const nameEl = document.createElement("div");
    const statusEl = document.createElement("div");
    statusEl.className = "word-hp-text";
    element.appendChild(label);
    element.appendChild(nameEl);
    element.appendChild(statusEl);
    element.style.left = x + "px";
    element.style.top = y + "px";
    game.appendChild(element);

    const ally = {
        element, nameEl, statusEl, x, y,
        disabled: false, progress: 0, text: "", cooldown: ALLY_COOLDOWN,
        maxHp: Math.max(1, Math.ceil(maxHp * 0.5)), hp: Math.max(1, Math.ceil(maxHp * 0.5))
    };
    allies.push(ally);
    updateAllyDisplay(ally);
}

function updateAllyDisplay(ally) {
    if (ally.disabled) {
        ally.element.classList.add("down");
        ally.nameEl.innerText = displayText(ally.text);
        ally.statusEl.innerText = "복구 0/1";
    } else {
        ally.element.classList.remove("down");
        ally.nameEl.innerText = "병사";
        ally.statusEl.innerText = "❤ " + fmt(ally.hp) + "/" + ally.maxHp;
    }
}

function progressAllyRevive(ally) {
    // 단어를 한 번 입력하면 바로 부활 (체력 가득)
    ally.disabled = false;
    ally.progress = 0;
    ally.hp = ally.maxHp;
    ally.cooldown = ALLY_COOLDOWN;
    message.innerText = "아군 병사가 부활했습니다!";
    updateAllyDisplay(ally);
}

// 아군에 닿을 수 있는 적인가 (고정된 지휘관 병사와 보스 본체는 제외)
function canTouchAlly(word) {
    if (word.element.style.display === "none") return false;
    if (word.type === "boss") return false;
    if (word.isCommanderMinion && word.commanderRole !== "assassin") return false;
    return true;
}

function updateAllies(delta) {
    if (allies.length === 0) return;
    for (const ally of allies) {
        if (ally.disabled) continue;

        const aw = ally.element.offsetWidth;
        const ah = ally.element.offsetHeight;
        // 플레이어 최대 체력의 절반 (최대 체력이 바뀌면 같이 조정)
        const targetMax = Math.max(1, Math.ceil(maxHp * 0.5));
        if (targetMax !== ally.maxHp) {
            ally.hp = Math.min(targetMax, ally.hp + Math.max(0, targetMax - ally.maxHp));
            ally.maxHp = targetMax;
            updateAllyDisplay(ally);
        }

        // 닿은 적 단어는 한 번만 체력을 깎고, 이후 이 아군에게 피해를 주지 않는다
        for (const word of fallingWords) {
            if (!canTouchAlly(word)) continue;
            const ew = word.element.offsetWidth;
            const eh = word.element.offsetHeight;
            const overlap = Math.abs(word.x - ally.x) * 2 < (ew + aw) &&
                word.y < ally.y + ah && ally.y < word.y + eh;
            if (!overlap) continue;
            word.touchedAllies = word.touchedAllies || new Set();
            if (word.touchedAllies.has(ally)) continue;
            word.touchedAllies.add(ally);
            const dmg = word.attackPower || getEnemyAttackPower(word.gimmick);
            ally.hp = Math.max(0, ally.hp - dmg);
            const pop = document.createElement("div");
            pop.className = "damagePopup";
            pop.style.left = ally.x + "px";
            pop.style.bottom = "100px";
            pop.style.fontSize = "22px";
            pop.innerText = "-" + fmt(dmg);
            game.appendChild(pop);
            setTimeout(() => pop.remove(), 900);
            if (ally.hp <= 0) {
                ally.disabled = true;
                ally.progress = 0;
                ally.text = pickAllyText();
                message.innerText = "아군 병사가 쓰러졌습니다! 표시된 단어를 한 번 입력해 복구하세요.";
                break;
            }
        }
        updateAllyDisplay(ally);
        if (ally.disabled) continue;

        ally.cooldown -= delta;
        if (ally.cooldown <= 0) {
            ally.cooldown = ALLY_COOLDOWN;
            const cx = ally.x;
            const cy = ally.y + ah / 2;
            const damage = getAttackPower();
            let near = null, nd = Infinity;
            fallingWords.forEach(word => {
                if (!canTakeDamage(word, false)) return;
                const d = Math.hypot(word.x - cx, word.y - cy);
                if (d < nd) { nd = d; near = word; }
            });
            if (near) {
                showLinkLine(cx, cy, near.x, near.y + near.element.offsetHeight / 2);
                dealExtraDamage(near, damage);
            }
        }
    }
}
