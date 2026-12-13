// ====================================
// js/perks/heavenPerks.js — 뒤틀린 천국의 연민 보상(유산) 4종
//   bless 상냥한 축복과 은혜 / rose 붉은 장미의 꽃잎 / thorn 가시 돋친 사랑 / pas 배척받은 파 드 되
// ====================================

// ---------- 상냥한 축복과 은혜 ----------
function blessOnLevelUp() {
    if (perks.bless) heavenHealPlayer(0.049);
}
function blessOnBossReward() {
    if (perks.bless) heavenHealPlayer(0.49, "🕊 상냥한 축복과 은혜!");
}
function blessXpMult() { return perks.bless ? 1.49 : 1; }

// ---------- 붉은 장미의 꽃잎 ----------
let roseClock = 0, roseBloom = 0, roseLast = null, roseAllies = [];

function roseBloomMult() { return perks.rose ? 1 + 0.245 * roseBloom : 1; }

const ROSE_CHEER = ["힘내요, 조금만 더!", "당신은 충분히 잘하고 있어요.", "숨을 고르고, 다시 한 번.",
    "넘어져도 괜찮아요. 제가 곁에 있을게요.", "다음 단어가 당신을 기다리고 있어요!"];

function roseTargets() {
    return fallingWords.filter(w => w.element.style.display !== "none" && canTakeDamage(w, false));
}

function roseScreenHit(mult) {
    roseTargets().forEach(w => {
        dealExtraDamage(w, getAttackPower() * mult);
        w.stunMs = Math.max(w.stunMs || 0, 490);
        w.element.classList.add("stunned");
    });
}

function roseAssist(id) {
    switch (id) {
        case "shield": {
            const a = Math.ceil(maxHp * 0.03 + (maxHp - hp) * 0.1);
            hvShield += a; hvShieldMs = 8000;
            return "🛡 보호막 " + a;
        }
        case "resolve":
            hvResolve++;
            return "✝ 결의 +1";
        case "hits": {
            if (roseLast && roseLast !== "hits" && Math.random() < 0.5) {
                return "🔂 " + roseAssist(roseLast);
            }
            for (let i = 0; i < 6; i++) {
                const t = roseTargets();
                if (t.length === 0) break;
                dealExtraDamage(hvRand(t), getAttackPower());
            }
            return "🗡 6연타";
        }
        case "ally": {
            const fast = Math.random() < 0.5;
            const el = document.createElement("div");
            el.className = "roseAlly " + (fast ? "fast" : "slow");
            el.innerText = fast ? "🕊" : "🐢";
            const x = 40 + Math.random() * (game.clientWidth - 80);
            el.style.left = x + "px";
            game.appendChild(el);
            roseAllies.push({ el, x, y: game.clientHeight - 40, vy: fast ? 0.45 : 0.14, mult: fast ? 1.7 : 4.9, hit: new Set() });
            return fast ? "🕊 빠른 동료(닿으면 ×1.7)" : "🐢 느린 동료(닿으면 ×4.9)";
        }
        case "screen":
            roseScreenHit(1.49);
            return "💥 화면 ×1.49 + 0.49초 정지";
        case "bloom":
            roseBloom++;
            if (roseBloom >= 3) {
                roseBloom = 0;
                roseScreenHit(4.9);
                return "🌹 만개! 화면 ×4.9";
            }
            return "🌹 개화 " + roseBloom + "/3 (피해 +" + (roseBloom * 24.5).toFixed(1) + "%)";
        default:
            return "💬 " + hvRand(ROSE_CHEER);
    }
}

function roseAct() {
    const id = hvRand(["shield", "resolve", "hits", "ally", "screen", "bloom", "cheer"]);
    const msg = roseAssist(id);
    if (id !== "hits" || !msg.startsWith("🔂")) roseLast = id;
    message.innerText = "🌹 붉은 장미의 꽃잎: " + msg;
    showDamagePopup("🌹", "heal");
    updateStatus();
    flushRewards();
}

function roseTickAllies(delta) {
    for (const a of roseAllies.slice()) {
        a.y -= a.vy * delta;
        a.el.style.top = a.y + "px";
        fallingWords.slice().forEach(w => {
            if (a.hit.has(w) || w.element.style.display === "none") return;
            if (Math.abs(w.x - a.x) < 70 && Math.abs(w.y + 20 - a.y) < 34 && canTakeDamage(w, false)) {
                a.hit.add(w);
                dealExtraDamage(w, getAttackPower() * a.mult);
            }
        });
        if (a.y < -40) { a.el.remove(); roseAllies.splice(roseAllies.indexOf(a), 1); }
    }
}

// ---------- 가시 돋친 사랑 ----------
function thornFire(x, y) {
    const AP = getAttackPower() * 0.49;
    for (let i = 0; i < 8; i++) {
        const ang = Math.random() * Math.PI * 2;
        const dx = Math.cos(ang), dy = Math.sin(ang);
        const line = document.createElement("div");
        line.className = "thornLine";
        line.style.left = x + "px";
        line.style.top = y + "px";
        line.style.transform = "rotate(" + ang + "rad)";
        game.appendChild(line);
        requestAnimationFrame(() => { line.style.width = "900px"; line.style.opacity = "0"; });
        setTimeout(() => line.remove(), 450);
        fallingWords.slice().forEach(w => {
            if (w.element.style.display === "none" || !canTakeDamage(w, false)) return;
            const vx = w.x - x, vy = (w.y + 20) - y;
            const along = vx * dx + vy * dy;
            const perp = Math.abs(vx * dy - vy * dx);
            if (along > 0 && perp < 40) dealExtraDamage(w, AP);
        });
    }
}

// ---------- 배척받은 파 드 되 ----------
// 직전에 친 단어와 글자 수가 '다르면' 춤이 이어진다(스택 +1, 최대 4). 같으면 끊긴다.
// 스택 1개당 내 피해 +10%. 4스택이 찬 공격 직후엔 파트너가 무작위 적 하나를 공격력 ×2로 벤다.
let pasStacks = 0, pasLast = null, pasPending = false;

function pasMult() { return perks.pas ? 1 + 0.1 * pasStacks : 1; }

function pasOnDirect(target) {
    if (!perks.pas) return;
    const len = Array.from(target.text).length;
    if (pasLast !== null) if (len !== pasLast) pasStacks = Math.min(4, pasStacks + 1);
    pasLast = len;
    if (pasStacks >= 4) pasPending = true;
}

function pasAfter(target) {
    if (!pasPending) return;
    pasPending = false;
    pasStacks = 0;
    const cx = target.x, cy = target.y + target.element.offsetHeight / 2;
    const fx = document.createElement("div");
    fx.className = "ring-pop";
    fx.style.cssText = "left:" + cx + "px;top:" + cy + "px;width:298px;height:298px;" +
        "border:3px solid rgba(255,150,200,.95);box-shadow:0 0 22px rgba(255,150,200,.9);";
    game.appendChild(fx);
    setTimeout(() => fx.remove(), 650);
    fallingWords.slice().forEach(w => {
        if (w === target || !canTakeDamage(w, false)) return;
        const wy = w.y + w.element.offsetHeight / 2;
        if (Math.hypot(w.x - cx, wy - cy) <= 149) dealExtraDamage(w, getAttackPower() * 2);
    });
    showDamagePopup("💃 파 드 되!", "heal");
}

// ---------- 공통 ----------
function heavenPerkTick(delta) {
    if (perks.rose) {
        roseClock += delta;
        if (roseClock >= 4900) { roseClock -= 4900; roseAct(); }
        roseTickAllies(delta);
    }
}

function heavenPerkReset() {
    roseClock = 0; roseBloom = 0; roseLast = null;
    roseAllies.forEach(a => a.el.remove());
    roseAllies = [];
    pasStacks = 0; pasLast = null; pasPending = false;
}
