// ====================================
// js/bosses/seed.js — 보스: 타오르는 재앙의 씨앗
// ====================================

// ====================================
// 타오르는 재앙의 씨앗
// ====================================

const SEED_IGNITE_INTERVAL = 600;

 // 발화 획득 주기 (기존 1초에서 40% 감소)

// 폭발 이펙트
function showFireExplosion(big) {
    const fx = document.createElement("div");
    fx.className = "fire-explosion" + (big ? " big" : "");
    game.appendChild(fx);
    setTimeout(() => fx.remove(), big ? 1250 : 750);
}

// 발화/겁화/멸화가 쌓일수록 점점 불타오르는 심볼과 화면 테두리 불길
let flameFxKey = "";

function updateFlameFx(st) {
    const key = st.ignite + "," + st.kalpa + "," + st.extinction;
    if (key === flameFxKey) return;
    flameFxKey = key;
    const heat = (st.extinction * 36 + st.kalpa * 6 + st.ignite) / 216;
    const glow = document.getElementById("flameGlow");
    glow.style.display = "block";
    glow.style.boxShadow = "inset 0 0 " + Math.round(30 + heat * 170) +
        "px rgba(255," + Math.round(140 - heat * 120) + ",0," + (0.15 + heat * 0.65).toFixed(2) + ")";
    const box = document.getElementById("flameSymbols");
    box.style.display = "flex";
    box.innerHTML =
        '<span class="f3">' + "☄️".repeat(st.extinction) + '</span>' +
        '<span class="f2">' + "🔥".repeat(st.kalpa) + '</span>' +
        '<span class="f1">' + "🔥".repeat(st.ignite) + '</span>';
}

function updateSeedBoss(boss, delta) {
    const st = boss.bs;
    updateTelegraph(boss, delta);
    if (gameOver) return;

    // 0.6초마다 발화 +1 → 6이면 겁화 +1 → 6이면 멸화 +1 → 6이면 즉사급 피해
    st.igniteClock += delta;
    while (st.igniteClock >= SEED_IGNITE_INTERVAL) {
        st.igniteClock -= SEED_IGNITE_INTERVAL;
        st.ignite++;
        if (st.ignite >= 6) {
            st.ignite = 0;
            st.kalpa++;
            if (st.kalpa >= 6) {
                st.kalpa = 0;
                st.extinction++;
                if (st.extinction >= 6) {
                    st.extinction = 0;
                    // 방어/무적/회피 무시
                    showFireExplosion(true);
                    const dealt = loseHpTrue(666666);
                    updateStatus();
                    message.innerText = dealt > 0
                        ? "💀 멸화 폭발! 체력 -666666"
                        : "[테스트 무적] 멸화 폭발을 무시했습니다.";
                    if (hp <= 0) { endGame(); return; }
                }
            }
        }
    }

    // 3초마다 플레이어 공격 (마지막 1초 동안 예고 링)
    if (!boss.telegraph) {
        st.attackClock += delta;
        if (st.attackClock >= 2000) {
            startTelegraph(boss, 1000, () => {
                st.attackClock = 0;
                const damage = boss.attackPower + playerAsh;
                bossHitPlayer(damage, "씨앗의 공격!");
                if (gameOver) return;
                playerFlame++;
                if (playerFlame >= 4) {
                    playerFlame = 0;
                    playerAsh++;
                    showFireExplosion(false);
                    bossHitPlayer(6, "🔥 불꽃 폭발!");
                    message.innerText += " (차갑게 식은 재 " + playerAsh + ")";
                }
                // 매 공격마다 차갑게 식은 재 x 6% 만큼 체력 회복
                if (playerAsh > 0 && !gameOver) {
                    const before = boss.hp;
                    boss.hp = Math.min(boss.maxHp,
                        boss.hp + boss.maxHp * 0.06 * playerAsh);
                    updateWordHealth(boss);
                    message.innerText += " 🩹 씨앗이 체력 " + fmt(boss.hp - before) + " 회복";
                }
            });
        }
    }

    updateFlameFx(st);
    setBossHud(
        "<strong>타오르는 재앙의 씨앗</strong><br>" +
        "발화 " + st.ignite + "/6 · 겁화 " + st.kalpa + "/6 · " +
        "<span style='color:#ff6b6b'>멸화 " + st.extinction + "/6</span><br>" +
        "플레이어: 🔥 꺼지지 않는 불꽃 " + playerFlame + "/4 · " +
        "🌫 차갑게 식은 재 " + playerAsh);
}
