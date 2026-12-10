// ====================================
// js/bosses/brain.js — 보스: 전뇌적 유희의 사역
// ====================================

// ====================================
// 전뇌적 유희의 사역
// ====================================

const BRAIN_DISRUPTIONS = [
    { id: "flip", name: "화면 뒤집기" },
    { id: "gray", name: "회색 안개" },
    { id: "reflect", name: "반사" },
    { id: "jamo", name: "단어 분리" },
    { id: "rotate", name: "화면 회전" },
    { id: "blur", name: "흐릿한 시야" },
    { id: "dark", name: "암전" }
];

const BRAIN_NAME1 = "전뇌적 유희의 사역";
const BRAIN_NAME2 = "전뇌적 지배의 자비";

function brainName(boss) { return boss && boss.bs && boss.bs.phase === 2 ? BRAIN_NAME2 : BRAIN_NAME1; }

function initBrainBoss(boss, phase) {
    boss.displayName = phase === 2 ? BRAIN_NAME2 : BRAIN_NAME1;
    if (phase === 2) {
        boss.element.style.color = "#4a1c1c";
        boss.element.style.textShadow =
            "0 0 8px #ff2a2a, 0 0 18px #c40000, 0 0 32px #5e0000";
    } else {
        boss.element.style.color = "#3b4541";
        boss.element.style.textShadow =
            "0 0 8px #2dff7a, 0 0 18px #19c75a, 0 0 32px #0a8f3a";
    }
    boss.bs = { phase, disruptClock: 0, current: null, flipAxis: null,
                attackClock: 0, reflectClock: 0,
                flipOn: false, flipClock: 0, flipNext: 0, counterBusy: false };
}

function resetBrainFx() {
    game.style.transform = "";
    game.classList.remove("brain-blur", "brain-blur2");
    document.getElementById("grayOverlay").classList.remove("deep");
    document.getElementById("grayOverlay").style.display = "none";
    document.getElementById("darkOverlay").style.display = "none";
}

// 방해가 바뀔 때마다 전뇌적 유희의 사역은 화면 중앙 60% 영역의 무작위 위치로 이동
function moveBrainBoss(boss) {
    const W = game.clientWidth, H = game.clientHeight;
    const hw = boss.element.offsetWidth / 2, h = boss.element.offsetHeight;
    const minX = Math.max(W * 0.2, hw + 8), maxX = Math.min(W * 0.8, W - hw - 8);
    const minY = Math.max(H * 0.2, 78), maxY = Math.min(H * 0.8 - h, H - 70 - h);
    boss.x = minX + Math.random() * Math.max(0, maxX - minX);
    boss.y = minY + Math.random() * Math.max(0, maxY - minY);
    boss.element.style.transition = "left .4s ease, top .4s ease";
    boss.element.style.left = boss.x + "px";
    boss.element.style.top = boss.y + "px";
    setTimeout(() => { boss.element.style.transition = ""; }, 450);
}

function applyBrainDisruption(boss, id) {
    const st = boss.bs;
    // 이전 방해 해제
    resetBrainFx();
    boss.reflecting = false;
    boss.element.classList.remove("reflecting", "counter");
    if (jamoMode) {
        jamoMode = false;
        refreshAllWordText();
    }

    st.current = id;
    const p2 = st.phase === 2;
    st.flipOn = true;
    st.flipClock = 0;
    st.flipNext = 300 + Math.random() * 900;
    if (id === "flip") {
        st.flipAxis = Math.random() < 0.5 ? "X" : "Y";
        game.style.transform = st.flipAxis === "X" ? "scaleX(-1)" : "scaleY(-1)";
    } else if (id === "rotate") {
        game.style.transform = "rotate(180deg)";
    } else if (id === "blur") {
        game.classList.add(p2 ? "brain-blur2" : "brain-blur");
    } else if (id === "dark") {
        document.getElementById("darkOverlay").style.display = "block";
    } else if (id === "gray") {
        document.getElementById("grayOverlay").classList.toggle("deep", p2);
        document.getElementById("grayOverlay").style.display = "block";
    } else if (id === "reflect") {
        st.reflectClock = 0;
    } else if (id === "jamo") {
        jamoMode = true;
        refreshAllWordText();
    }
}

function updateBrainBoss(boss, delta) {
    const st = boss.bs;
    updateTelegraph(boss, delta);
    if (gameOver) return;

    // 5초마다 방해 변경 (현재 방해는 다시 뽑지 않음)
    st.disruptClock += delta;
    if (st.current === null || st.disruptClock >= 5000) {
        const first = st.current === null;
        st.disruptClock = 0;
        if (!first) moveBrainBoss(boss);
        const options = BRAIN_DISRUPTIONS.filter(d => d.id !== st.current);
        applyBrainDisruption(boss, options[Math.floor(Math.random() * options.length)].id);
        const d = BRAIN_DISRUPTIONS.find(x => x.id === st.current);
        message.innerText = brainName(boss) + "의 방해: " + d.name +
            (st.current === "flip"
                ? (st.flipAxis === "X" ? " (좌우)" : " (상하)") : "");
    }

    // 2페이즈: 화면 뒤집기/회전이 랜덤한 주기로 계속 이어진다 (방해가 끝나면 resetBrainFx로 원래대로)
    if (st.phase === 2 && (st.current === "flip" || st.current === "rotate")) {
        st.flipClock += delta;
        if (st.flipClock >= st.flipNext) {
            st.flipClock = 0;
            st.flipNext = 250 + Math.random() * 1150;
            st.flipOn = !st.flipOn;
            if (!st.flipOn) {
                game.style.transform = "";
            } else if (st.current === "flip") {
                st.flipAxis = Math.random() < 0.5 ? "X" : "Y";
                game.style.transform = st.flipAxis === "X" ? "scaleX(-1)" : "scaleY(-1)";
            } else {
                game.style.transform = "rotate(180deg)";
            }
        }
    }

    // 반사: 2.5초 주기의 마지막 1초 (지속 시간 2배)
    if (st.current === "reflect") {
        st.reflectClock += delta;
        const on = (st.reflectClock % 2500) >= 1500;
        if (on !== !!boss.reflecting) {
            boss.reflecting = on;
            boss.element.classList.toggle("reflecting", on);
            boss.element.classList.toggle("counter", on && st.phase === 2);
        }
    }

    // 7초마다 플레이어에게 피해 (마지막 1초 동안 예고 링)
    if (!boss.telegraph) {
        st.attackClock += delta;
        if (st.attackClock >= 3690) {
            startTelegraph(boss, 1000, () => {
                st.attackClock = 0;
                // 플레이어가 입력 중이면 패링당함: 2배 피해 + 3초 행동 불가
                const typingNow = typing.value.length > 0 || isComposingKorean;
                if (typingNow) {
                    const dealt = bossHitPlayer(boss.attackPower * 2,
                        "⚔ 패링당했습니다! 2배 피해!");
                    if (dealt > 0 && !gameOver) {
                        clearTyping();
                        lockTyping(3000);
                        hammerShake();
                        showLockText();
                    }
                } else {
                    bossHitPlayer(boss.attackPower, brainName(boss) + "의 공격!");
                }
            });
        }
    }

    const d = BRAIN_DISRUPTIONS.find(x => x.id === st.current);
    setBossHud(
        "<strong>" + brainName(boss) + "</strong> · 방해: " + (d ? d.name : "-") +
        (boss.reflecting ? (st.phase === 2
            ? " <span style='color:#ff3b3b'>⚔ 카운터 중! 공격하면 즉사</span>"
            : " <span style='color:#ff6b6b'>🔁 반사 중! 공격 금지</span>") : "") +
        (boss.telegraph && boss.telegraph.left >= boss.telegraph.duration * 0.5
            ? " <span style='color:#7dffb0'>⚔ 패링 가능!</span>"
            : (boss.telegraph ? " <span style='color:#ff9d6b'>⚠ 입력 중이면 패링당함</span>" : "")) +
        (boss.stunMs > 0 ? " <span style='color:#ffe14d'>😵 행동 불가</span>" : "") +
        "<br>다음 방해까지 " + Math.max(0, (5000 - st.disruptClock) / 1000).toFixed(1) +
        "초 · 다음 공격까지 " + Math.max(0, (4690 - st.attackClock - (boss.telegraph ? 1000 - boss.telegraph.left : 0)) / 1000).toFixed(1) + "초");
}

// ====================================
// 2페이즈 (전뇌적 지배의 자비)
// ====================================

let brainFakeTimer = null;

// 1페이즈 처치: 보상 화면이 뜬 것처럼 보이다가 2초 뒤 화면이 갈라지며 2페이즈로 이어진다
function brainIntercept(boss) {
    bossActive = false;
    bossIntroActive = false;
    clearTimeout(bossIntroTimeout);
    document.getElementById("bossIntroOverlay").style.display = "none";
    clearBossEffects();
    document.getElementById("bossAlert").style.display = "none";
    gameRunning = false;
    clearInterval(spawnTimer);
    clearInterval(animationTimer);
    typing.blur();
    message.innerText = "🎉 보스 처치! 적들의 공격력이 " + (getEnemyAttackPower() + 1) + "로 증가했습니다!";
    pendingBossReward = {
        bossName: BRAIN_NAME1,
        options: shuffle(BOSS_REWARDS[BRAIN_NAME1]).slice(0, choiceCount()),
        threat: BOSS_THREATS[bossesDefeated] || null,
        fake: true, brainFake: true
    };
    showBossRewardScreen();
    const scr = document.getElementById("upgradeScreen");
    scr.style.pointerEvents = "none";
    clearTimeout(brainFakeTimer);
    brainFakeTimer = setTimeout(() => {
        if (gameOver) return;
        message.innerText = "…？";
        screenSlash(scr, () => {
            scr.style.display = "none";
            scr.style.pointerEvents = "";
            pendingBossReward = null;
            // 조각이 떨어진 뒤 화면 전체에 노이즈가 번지다가 2페이즈가 시작된다
            screenNoise(() => {
                if (gameOver) return;
                createBoss(BRAIN_NAME1, { phase: 2 });
            }, BRAIN_NAME2);
        });
    }, 2000);
}

// 2페이즈 카운터: 화면을 가르며 즉사. 부활(백업 코어 등)은 적용된다.
function brainCounterKill(boss) {
    const st = boss.bs;
    if (st.counterBusy) return;
    st.counterBusy = true;
    gameRunning = false;
    clearInterval(spawnTimer);
    clearInterval(animationTimer);
    typing.blur();
    typing.disabled = true;
    message.innerText = "⚔ 카운터!";
    screenSlash(game, () => {
        st.counterBusy = false;
        if (gameOver) return;
        boss.reflecting = false;
        boss.element.classList.remove("reflecting", "counter");
        st.reflectClock = 0;
        loseHpTrue(hp + 999999);
        updateStatus();
        if (hp <= 0) { endGame(); return; }
        // 부활했다면 이어서 진행
        clearTyping();
        typing.disabled = false;
        gameRunning = true;
        updateTimers();
        typing.focus();
    }, { red: true });
}
