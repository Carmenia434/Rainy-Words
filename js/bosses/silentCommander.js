// ====================================
// js/bosses/silentCommander.js — 보스: 침묵의 지휘관 (병사, 공격 예고)
// ====================================

// ====================================
// 보스 생성
// ====================================

const COMMANDER_TELEGRAPH_MS = 3735; // 2250 × 1.66

// 공격 대기 중인 병사의 공격 예약을 취소한다 (피해를 받지 않는 상태여도 직접 입력하면 취소)
function cancelCommanderAttack(word) {
    if (!silentCommanderState || !word.attackPending) return false;
    silentCommanderState.pendingAttacks =
        silentCommanderState.pendingAttacks.filter(item => item.word !== word);
    word.attackPending = false;
    word.element.classList.remove("attack-ready");
    removeAttackRing(word);
    return true;
}

function createCommanderMinion(role, label, x, y, usedWords) {
    let name = randomWord();
    let attempts = 0;
    while (usedWords.has(name) && attempts < 100) {
        name = randomWord(name);
        attempts++;
    }
    usedWords.add(name);

    const hpValue = getBaseWordHP() * 3; // 부하는 일반 단어의 3배 체력
    const word = createWordObject(name, "commanderMinion", hpValue);
    word.isCommanderMinion = true;
    word.commanderRole = role;
    word.element.classList.add("role-" + role);
    word.x = x;
    word.y = y;
    word.element.style.left = x + "px";
    word.element.style.top = y + "px";
    setWordLabel(word, label);
    word.attackPower = getEnemyAttackPower() * 2; // 일반 단어의 2배 공격력

    if (role === "wall") {
        word.isWall = true;
        word.element.classList.add("wall");
    }
    if (role === "assassin") {
        // 암살자: 단어, 라벨, 체력바, 체력 숫자 모두 같은 투명도
        word.baseOpacity = 0.05;
        applyWordOpacity(word);
        word.attackCooldown = 10000 / 1.5 / 2 * 0.67; // 주기 50% 단축, 이후 33% 추가 단축
        word.moveAngle = Math.random() * Math.PI * 2;
        word.turnTimer = 1000 + Math.random() * 2000;
    } else {
        word.attackCooldown = 10000 / 2 * 0.67; // 주기 50% 단축, 이후 33% 추가 단축
    }
    if (role === "berserker") {
        word.attackPower = Math.ceil(word.attackPower * 1.25);
    }
    return word;
}

function spawnSilentCommanderMinions(boss) {
    const usedWords = new Set([boss.text]);
    const width = game.clientWidth;
    const height = game.clientHeight;
    const generals = [];

    // 보스 바로 아래에 일반 병사 5명 배치
    // 좁은 화면(모바일)에서는 간격을 넓히고 위아래로 엇갈리게 배치한다.
    const narrow = width < 560;
    for (let i = 0; i < 5; i++) {
        const x = narrow ? 40 + (width - 80) * i / 4 : width * (i + 1) / 6;
        const y = narrow ? (i % 2 === 0 ? 165 : 225)
                         : Math.min(height - 125, 190);
        generals.push(createCommanderMinion(
            "general", "일반 병사", x, y, usedWords
        ));
    }

    // 좌측 상단과 우측 상단의 기사 2명 (살아 있으면 지휘관 공격 불가)
    const knights = [
        createCommanderMinion("knight", "기사", 55, 105, usedWords),
        createCommanderMinion("knight", "기사", width - 55, 105, usedWords)
    ];

    const specialRoles = shuffle([
        ["wall", "방패 병사"],
        ["catapult", "투석기"],
        ["assassin", "암살자"],
        ["berserker", "광전사"]
    ]);
    // 특수 병사 4명: 일반 병사 줄 아래쪽에 2x2 격자로 배치(서로 겹치지 않게)
    const rowY1 = Math.min(height - 190, 270);
    const rowY2 = Math.min(height - 115, rowY1 + 90);
    const slots = shuffle(narrow
        ? [0, 1, 2, 3].map(i => [width * (i + 0.5) / 4, i % 2 === 0 ? 282 : 322])
        : [
            [width * 0.27, rowY1], [width * 0.73, rowY1],
            [width * 0.27, rowY2], [width * 0.73, rowY2]
        ]);
    const specials = specialRoles.map(([role, label], i) => {
        const jitterX = narrow ? 0 : (Math.random() - 0.5) * Math.min(30, width * 0.06);
        const jitterY = narrow ? 0 : (Math.random() - 0.5) * 16;
        return createCommanderMinion(
            role, label, slots[i][0] + jitterX, slots[i][1] + jitterY, usedWords
        );
    });

    silentCommanderState = {
        boss,
        minions: [...generals, ...knights, ...specials],
        elapsed: 0,
        pendingAttacks: [],
        commanderNextAttack: 0,
        batchStart: 0,
        batchCount: 0
    };
    setWordLabel(boss, "");
    message.innerText = "침묵의 지휘관 등장! 일반 병사부터 처치하세요.";
}

function commanderMinionsAlive() {
    if (!silentCommanderState) return [];
    return silentCommanderState.minions.filter(word =>
        fallingWords.includes(word) && word.hp > 0
    );
}

function canDamageCommanderTarget(word) {
    if (!silentCommanderState || !word) return true;
    const alive = commanderMinionsAlive();
    const generalsAlive = alive.some(item => item.commanderRole === "general");
    if (generalsAlive && word.commanderRole !== "general") return false;

    const knightAlive = alive.some(item => item.commanderRole === "knight");
    if (word.type === "boss" && knightAlive) return false;
    return true;
}

// 공격 예고 링: 12시 방향에서 시작해 반시계 방향으로 줄어든다.
function createAttackRing(word) {
    if (word.ring) return;
    const size = Math.max(word.element.offsetWidth, word.element.offsetHeight) + 40;
    const wrap = document.createElement("div");
    wrap.className = "attack-ring";
    wrap.style.width = size + "px";
    wrap.style.height = size + "px";
    wrap.innerHTML =
        '<svg viewBox="0 0 100 100">' +
        '<circle class="ring-track" cx="50" cy="50" r="46" pathLength="1"/>' +
        '<circle class="ring-fill" cx="50" cy="50" r="46" pathLength="1"' +
        ' transform="rotate(-90 50 50)" stroke-dasharray="1 1"/></svg>';
    word.element.appendChild(wrap);
    word.ring = wrap;
}

function removeAttackRing(word) {
    if (word.ring) {
        word.ring.remove();
        word.ring = null;
    }
}

function updateAttackRings() {
    const state = silentCommanderState;
    if (!state) return;
    for (const item of state.pendingAttacks) {
        if (!item.word.ring) continue;
        const left = (item.resolveAt - state.elapsed) / item.duration;
        const f = Math.max(0, Math.min(1, left));
        item.word.ring.querySelector(".ring-fill")
            .setAttribute("stroke-dasharray", f + " 1");
    }
}

function scheduleCommanderAttacks() {
    const state = silentCommanderState;
    if (!state) return;

    const alive = commanderMinionsAlive();
    const allMinionsDefeated = alive.length === 0;
    const boss = state.boss;

    if (allMinionsDefeated) {
        if (state.elapsed >= state.commanderNextAttack && !(boss.stunMs > 0)) {
            state.pendingAttacks.push({
                word: boss,
                resolveAt: state.elapsed + 650,
                duration: 650,
                commander: true
            });
            createAttackRing(boss);
            state.commanderNextAttack = state.elapsed + 1000;
            boss.element.classList.add("attack-ready");
        }
        return;
    }

    // 공격 주기가 절반이 된 만큼 예약 구간도 5초로 줄인다 (구간당 최대 5명)
    if (state.elapsed >= state.batchStart + 5000) {
        state.batchStart = state.elapsed;
        state.batchCount = 0;
    }

    const due = alive.filter(word =>
        !word.attackPending &&
        !(word.stunMs > 0) &&
        state.elapsed >= (word.nextAttackAt || word.attackCooldown || 5000)
    );

    // 10초 구간마다 최대 5명까지만 공격을 예약한다.
    due.sort((a, b) => (a.nextAttackAt || 0) - (b.nextAttackAt || 0));
    due.slice(0, Math.max(0, 5 - state.batchCount)).forEach(word => {
        state.batchCount++;
        word.attackPending = true;
        word.nextAttackAt = state.elapsed + (word.attackCooldown || 5000);
        word.element.classList.add("attack-ready");
        state.pendingAttacks.push({
            word,
            resolveAt: state.elapsed + COMMANDER_TELEGRAPH_MS, // 공격 대기 시간 +50%, 이후 +66%
            duration: COMMANDER_TELEGRAPH_MS,
            commander: false
        });
        createAttackRing(word);
    });
}

function resolveCommanderAttacks() {
    const state = silentCommanderState;
    if (!state) return;

    const ready = state.pendingAttacks.filter(item =>
        item.resolveAt <= state.elapsed
    );
    state.pendingAttacks = state.pendingAttacks.filter(item =>
        item.resolveAt > state.elapsed
    );

    for (const attack of ready) {
        const attacker = attack.word;
        if (!fallingWords.includes(attacker)) continue;
        attacker.attackPending = false;
        attacker.element.classList.remove("attack-ready");
        removeAttackRing(attacker);

        let damage = attacker.attackPower || getEnemyAttackPower();
        if (attacker.commanderRole === "catapult") {
            const generals = commanderMinionsAlive().filter(word =>
                word.commanderRole === "general"
            );
            if (generals.length > 0) {
                const chosen = generals[Math.floor(Math.random() * generals.length)];
                damage = chosen.attackPower * 3;
                chosen.hp -= chosen.maxHp * 0.1;
                if (chosen.hp <= 0) {
                    const index = fallingWords.indexOf(chosen);
                    if (index >= 0) removeWord(index);
                } else {
                    updateWordHealth(chosen);
                }
            }
        }

        const dealt = loseHp(damage);
        updateStatus();
        message.innerText = dealt === 0
            ? "🛡 무적으로 공격을 막았습니다!"
            : attack.commander
            ? "침묵의 지휘관의 공격 적중! 체력 -" + dealt
            : attacker.commanderRole === "catapult"
                ? "투석기 발사! 체력 -" + dealt
                : (attacker.commanderRole === "berserker"
                    ? "광전사의 강타! 체력 -" + dealt
                    : "병사의 공격 적중! 체력 -" + dealt);

        if (attacker.commanderRole === "berserker") {
            typing.disabled = true;
            clearTimeout(typingLockTimeout);
            typingLockTimeout = setTimeout(() => {
                if (!gameOver) {
                    typing.disabled = false;
                    typing.focus();
                }
            }, 2000);
        }

        if (hp <= 0) {
            endGame();
            return;
        }
    }
}

const ASSASSIN_SPEED = 0.5;

 // 틱(30ms)당 이동 픽셀

function moveAssassins(delta) {
    const state = silentCommanderState;
    const W = game.clientWidth;
    const H = game.clientHeight;
    for (const w of state.minions) {
        if (w.commanderRole !== "assassin" || !fallingWords.includes(w)) continue;
        if (w.stunMs > 0) continue;

        w.turnTimer -= delta;
        if (w.turnTimer <= 0) {
            w.moveAngle = Math.random() * Math.PI * 2;
            w.turnTimer = 1200 + Math.random() * 2000;
        }
        const step = ASSASSIN_SPEED * delta / 30 *
            (w.slowMs > 0 ? 1 - 0.05 * abilityLevels.freeze : 1);
        let nx = w.x + Math.cos(w.moveAngle) * step;
        let ny = w.y + Math.sin(w.moveAngle) * step;
        const minX = 45, maxX = W - 45, minY = 125, maxY = H - 75;
        if (nx < minX || nx > maxX) {
            w.moveAngle = Math.PI - w.moveAngle;
            nx = Math.max(minX, Math.min(maxX, nx));
        }
        if (ny < minY || ny > maxY) {
            w.moveAngle = -w.moveAngle;
            ny = Math.max(minY, Math.min(maxY, ny));
        }
        w.x = nx;
        w.y = ny;
        w.element.style.left = nx + "px";
        w.element.style.top = ny + "px";
    }
}

// 공격해도 피해를 받지 않는 적에게 방패 표식을 그린다
function updateShieldMarks() {
    const state = silentCommanderState;
    if (!state) return; // 틱 도중 게임오버로 상태가 비워진 경우
    const targets = [...state.minions, state.boss];
    for (const w of targets) {
        if (!fallingWords.includes(w)) continue;
        w.element.classList.toggle("protected", !canDamageCommanderTarget(w));
    }
}

function updateSilentCommander(delta) {
    const state = silentCommanderState;
    if (!state) return;
    state.elapsed += delta;
    moveAssassins(delta);
    scheduleCommanderAttacks();
    resolveCommanderAttacks();
    updateAttackRings();
    updateShieldMarks();
}
