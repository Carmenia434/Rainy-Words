// ====================================
// js/bosses/brain.js — 보스: 전뇌의 지배자
// ====================================

// ====================================
// 전뇌의 지배자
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

function resetBrainFx() {
    game.style.transform = "";
    game.classList.remove("brain-blur");
    document.getElementById("grayOverlay").style.display = "none";
    document.getElementById("darkOverlay").style.display = "none";
}

// 방해가 바뀔 때마다 전뇌의 지배자는 화면 중앙 80% 영역의 무작위 위치로 이동
function moveBrainBoss(boss) {
    const W = game.clientWidth, H = game.clientHeight;
    const hw = boss.element.offsetWidth / 2, h = boss.element.offsetHeight;
    const minX = Math.max(W * 0.1, hw + 8), maxX = Math.min(W * 0.9, W - hw - 8);
    const minY = Math.max(H * 0.1, 78), maxY = Math.min(H * 0.9 - h, H - 70 - h);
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
    boss.element.classList.remove("reflecting");
    if (jamoMode) {
        jamoMode = false;
        refreshAllWordText();
    }

    st.current = id;
    if (id === "flip") {
        st.flipAxis = Math.random() < 0.5 ? "X" : "Y";
        game.style.transform = st.flipAxis === "X" ? "scaleX(-1)" : "scaleY(-1)";
    } else if (id === "rotate") {
        game.style.transform = "rotate(180deg)";
    } else if (id === "blur") {
        game.classList.add("brain-blur");
    } else if (id === "dark") {
        document.getElementById("darkOverlay").style.display = "block";
    } else if (id === "gray") {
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
        message.innerText = "전뇌의 지배자의 방해: " + d.name +
            (st.current === "flip"
                ? (st.flipAxis === "X" ? " (좌우)" : " (상하)") : "");
    }

    // 반사: 2.5초 주기의 마지막 1초 (지속 시간 2배)
    if (st.current === "reflect") {
        st.reflectClock += delta;
        const on = (st.reflectClock % 2500) >= 1500;
        if (on !== !!boss.reflecting) {
            boss.reflecting = on;
            boss.element.classList.toggle("reflecting", on);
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
                    bossHitPlayer(boss.attackPower, "전뇌의 지배자의 공격!");
                }
            });
        }
    }

    const d = BRAIN_DISRUPTIONS.find(x => x.id === st.current);
    setBossHud(
        "<strong>전뇌의 지배자</strong> · 방해: " + (d ? d.name : "-") +
        (boss.reflecting ? " <span style='color:#ff6b6b'>🔁 반사 중! 공격 금지</span>" : "") +
        (boss.telegraph && boss.telegraph.left >= boss.telegraph.duration * 0.5
            ? " <span style='color:#7dffb0'>⚔ 패링 가능!</span>"
            : (boss.telegraph ? " <span style='color:#ff9d6b'>⚠ 입력 중이면 패링당함</span>" : "")) +
        (boss.stunMs > 0 ? " <span style='color:#ffe14d'>😵 행동 불가</span>" : "") +
        "<br>다음 방해까지 " + Math.max(0, (5000 - st.disruptClock) / 1000).toFixed(1) +
        "초 · 다음 공격까지 " + Math.max(0, (4690 - st.attackClock - (boss.telegraph ? 1000 - boss.telegraph.left : 0)) / 1000).toFixed(1) + "초");
}
