// ====================================
// js/core/loop.js — 게임 시작·타이머, 낙하 속도, 매 틱 처리(updateGame)
// ====================================

// ====================================
// 게임 시작
// ====================================

function rollBossQueue() {
    bossQueue = shuffle(bossWords.slice()).slice(0, bossClearCount());
    updateNextBoss();
}

// skipPick가 true면 시작 능력 선택 없이 바로 시작한다 (시작 능력을 고른 뒤 / 테스트용)
function startGame(skipPick) {

    if (gameRunning || gameOver || bossIntroActive || startPickActive ||
        pendingLevelUps > 0 || pendingBossReward) return;

    if (bossQueue.length === 0) rollBossQueue();
    document.getElementById("startOverlay").style.display = "none";
    document.getElementById("gameOverOverlay").style.display = "none";
    document.getElementById("clearOverlay").style.display = "none";
    if (!skipPick && !startAbility) {
        typing.blur();
        showStartPick();
        return;
    }

    gameRunning = true;
    document.getElementById("startOverlay").style.display = "none";
    document.getElementById("gameOverOverlay").style.display = "none";

    message.innerText = "단어를 제거하여 생존하세요!";

    typing.focus();

    updateTimers();
}

// ====================================
// 타이머 설정
// ====================================

function updateTimers() {

    clearInterval(spawnTimer);
    clearInterval(animationTimer);

    if (!gameRunning) return;

    let interval = Math.max(
        400,
        1500 - (gameDifficulty() - 1) * 45
    );

    interval *= Math.pow(
        0.85,
        riskLevels.swarm
    );

    interval *= 1.5; // 단어 생성 주기 +50%
    interval *= 0.88; // 단어 생성 주기 -12%

    spawnTimer = setInterval(() => { if (!testNoSpawn) createWord(); }, interval);

    animationTimer = setInterval(updateGame, 30);
}

// ====================================
// 낙하 속도
// ====================================

function getFallSpeed(word) {

    let speed = 1 + (gameDifficulty() - 1) * 0.08;
    speed *= ascSpeedMult();   // 승천 1: 이동속도 +5%

    // 고난: 빙판(+30%) / 극복 보상(-30%)
    if (word.type !== "boss") {
        if (hardshipOn("ice")) speed *= 1.3;
        speed *= hardshipSpeedMult();
    }

    // 시간 왜곡
    speed *= Math.max(0.1, 1 - 0.30 * abilityLevels.time);

    // 재앙의 속도
    speed *= 1 + 0.1 * riskLevels.fastWords;

    if ((word.type === "elite" || word.eliteTrait) && word.speedMultiplier) {
        speed *= word.speedMultiplier;
    }

    // 빙결
    if (word.slowMs > 0) {
        speed *= 1 - 0.05 * abilityLevels.freeze;
    }

    // 급강하: 화면 위 0%에서 중간 지점까지 점차 증가
    if (riskLevels.plunge > 0) {
        const r = Math.max(0, Math.min(1, word.y / Math.max(1, (game.clientHeight - 65) * 0.5)));
        speed *= 1 + 0.05 * riskLevels.plunge * r;
    }
    // 오타 처벌
    if (typoMs > 0) speed *= 1 + 0.1 * riskLevels.typoPenalty;

    // 바닥 감속: 화면 위 0% ~ 맨 아래 20% 감소
    if (abilityLevels.floor > 0) {
        const ratio = Math.max(0, Math.min(1, word.y / Math.max(1, game.clientHeight - 65)));
        speed *= 1 - 0.2 * ratio;
    }

    // 전체 이동 속도를 기존의 66%로 조정
    speed *= 0.66;
    return speed;
}

function updateAbilityTick(delta) {

    updatePartyTick(delta);
    updateAbilityExtras(delta);
    updateRiskExtras(delta);

    // 백업 코어: 부활 무적
    if (reviveMs > 0) {
        reviveMs = Math.max(0, reviveMs - delta);
        if (reviveMs === 0 && !(invulnMs > 0)) game.classList.remove("invuln");
    }
    // 방패 보상: 무적 시간
    if (invulnMs > 0) {
        invulnMs = Math.max(0, invulnMs - delta);
        if (invulnMs === 0) game.classList.remove("invuln");
    }

    // 광전사 보상: 피해 직후 행동 정지 시간
    fallingWords.forEach(word => {
        if (word.slowMs > 0) {
            word.slowMs -= delta;
            if (word.slowMs <= 0) {
                word.slowMs = 0;
                word.element.classList.remove("frozen");
            }
        }
        if (word.stunMs > 0) {
            word.stunMs -= delta;
            if (word.stunMs <= 0) {
                word.stunMs = 0;
                word.element.classList.remove("stunned");
            }
        }
    });

    // 최후의 보루: 화면 아래 33%의 단어에 0.5초마다 피해
    const zoneEl = document.getElementById("lastStandZone");
    zoneEl.style.display = (abilityLevels.lastStand > 0 && !bossActive) ? "block" : "none";
    if (abilityLevels.lastStand > 0 && !bossActive) {
        lastStandElapsed += delta;
        while (lastStandElapsed >= 500) {
            lastStandElapsed -= 500;
            const zoneTop = game.clientHeight * 0.67;
            const damage = getAttackPower() * 0.05 * abilityLevels.lastStand;
            fallingWords.slice().forEach(word => {
                if (word.element.style.display === "none") return;
                const centerY = word.y + word.element.offsetHeight / 2;
                if (centerY >= zoneTop && canTakeDamage(word, false)) {
                    dealExtraDamage(word, damage);
                }
            });
        }
    }

    updateAllies(delta);

    // 유희성 관망: 마지막 입력 이후 경과 시간
    if (perkGapMs >= 0) perkGapMs += delta;
    // 회피성 집착: 화면의 모든 단어에 피해
    if (perkEvadePending) {
        perkEvadePending = false;
        const dmg = getAttackPower() * 4.2;
        fallingWords.slice().forEach(w => {
            if (w.element.style.display !== "none" && canTakeDamage(w, false)) dealExtraDamage(w, dmg);
        });
        showDamagePopup("💢 회피성 집착! 모든 단어에 " + fmt(dmg), "heal");
    }
    updateDeepWave(delta);

    // 보스 보상 능력: 보호막 생성 / 대신 입력 / 불타는 씨앗 / 화염 장판
    if (perks.fore) {
        if (!perkShield) {
            perkShieldClock += delta;
            if (perkShieldClock >= 22000) {
                perkShieldClock = 0;
                perkShield = true;
                game.classList.add("shielded");
                setBarrier(true);
                showDamagePopup("🔰 보호막 생성", "heal");
            }
        }
        if (perkShieldPending) {
            perkShieldPending = false;
            shieldAutoType();
        }
    }
    if (perks.burn) {
        perkBurnClock += delta;
        if (perkBurnClock >= 5300) {
            perkBurnClock -= 5300;
            const dmg = getAttackPower() * 1.53;
            fallingWords.slice().forEach(w => {
                if (canTakeDamage(w, false)) dealExtraDamage(w, dmg);
            });
            message.innerText = "🔥 불타는 씨앗! 모든 단어에 " + fmt(dmg) + " 피해";
        }
    }
    updateFireFields(delta);
    if (perks.purgatory) updatePurgatory(delta);
    flushRewards();
}

function updateGame() {
    if (!gameRunning || bossIntroActive) return;

    updateAbilityTick(30);
    if (!gameRunning || gameOver) return;
    heavenGlobalTick(30);
    if (!gameRunning || gameOver) return;

    if (regretTrial) { updateRegretTrial(30); return; }

    if (bossPending && !bossActive) {
        bossPending = false;
        createBoss();
        return;
    }

    if (bossActive) {
        const boss = fallingWords.find(word => word.type === "boss");
        if (!boss) return;

        if (boss.specialBoss === "silentCommander") {
            updateSilentCommander(ascDt());
            return;
        }
        if (boss.stunMs > 0 && boss.specialBoss !== "silentCommander") return; // 질서의 망치
        if (boss.specialBoss === "brain") { updateBrainBoss(boss, ascDt()); return; }
        if (boss.specialBoss === "seed") { updateSeedBoss(boss, ascDt()); return; }
        if (boss.specialBoss === "wave") { updateWaveBoss(boss, ascDt()); return; }
        if (boss.specialBoss === "regret") { updateRegretBoss(boss, ascDt()); return; }
        if (boss.specialBoss === "impossible") { updateImpossibleBoss(boss, ascDt()); return; }
        if (boss.specialBoss === "heaven") { updateHeavenBoss(boss, ascDt()); return; }

        // 보스는 화면 중앙에 고정되고, 주기적으로 공격을 준비한다.
        if (!(boss.stunMs > 0)) bossAttackElapsed += ascDt();

        if (!bossWarningActive && bossAttackElapsed >= 3600) {
            bossWarningActive = true;
            bossWarningElapsed = 0;
            document.getElementById("bossAlert").innerText =
                "‼ 보스의 충격파 공격! 타격 임박 ‼";
            document.getElementById("bossAlert").style.display = "block";
            message.innerText = "보스가 강력한 충격파를 모으고 있습니다!";
        }

        if (bossWarningActive) {
            bossWarningElapsed += ascDt();
            if (bossWarningElapsed >= 900) {
                const shockwave = document.createElement("div");
                shockwave.id = "bossShockwave";
                game.appendChild(shockwave);
                setTimeout(() => shockwave.remove(), 700);

                const damage = boss.attackPower || getEnemyAttackPower() * 2;
                const dealt = loseHp(damage);
                updateStatus();
                message.innerText = dealt > 0
                    ? "💥 보스의 충격파 적중! 체력 -" + dealt
                    : "🛡 무적으로 충격파를 막았습니다!";

                bossWarningActive = false;
                bossWarningElapsed = 0;
                bossAttackElapsed = 0;
                document.getElementById("bossAlert").innerText =
                    "⚠ BOSS 전투 중 ⚠";

                if (hp <= 0) {
                    endGame();
                    return;
                }
            }
        }
        return; // 보스전 중 기존 단어들은 정지 상태
    }

    for (let i = fallingWords.length - 1; i >= 0; i--) {
        let word = fallingWords[i];
        if (word.stunMs > 0) continue;
        const fallSpeed = getFallSpeed(word);
        if (riskLevels.erratic > 0) {
            // 변칙 행동: 수직에서 n도 틀어져 이동 (좌/우는 단어마다 무작위)
            if (!word.driftSign) word.driftSign = Math.random() < 0.5 ? -1 : 1;
            const angle = riskLevels.erratic * Math.PI / 180;
            word.y += fallSpeed * Math.cos(angle);
            word.x = Math.max(10, Math.min(game.clientWidth - 10,
                word.x + word.driftSign * fallSpeed * Math.sin(angle)));
            word.element.style.left = word.x + "px";
        } else {
            word.y += fallSpeed;
        }
        word.element.style.top = word.y + "px";

        if (word.y > game.clientHeight - 65) {
            const damage = word.attackPower || getEnemyAttackPower(word.gimmick);
            removeWord(i);
            deathCause = describeKiller(word);
            loseHp(damage);
            updateStatus();

            if (hp <= 0) {
                endGame();
                return;
            }
        }
    }
}
