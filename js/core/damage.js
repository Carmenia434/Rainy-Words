// ====================================
// js/core/damage.js — 피해 처리: 플레이어 피격, 단어 피해(damageWord), 처치 결과, 추가 피해
// ====================================

function getEnemyAttackPower(gimmick = null) {
    let power = 1 + bossesDefeated;
    if (gimmick === "madness" || gimmick === "balance") power *= 2;
    if (hardshipOn("feast")) power *= 2;   // 고난: 연회
    power *= ascStatMult();                // 승천 공통
    return power;
}

// 방어/무적/회피를 모두 무시하는 피해 (멸화 폭발 전용).
// 회피성 집착: 공격당한 횟수(막거나 피한 공격 포함)를 센다
function perkCountAttacked() {
    if (!perks.evade) return;
    if (++perkEvadeCount >= 4) {
        perkEvadeCount = 0;
        perkEvadePending = true; // 다음 틱에 처리 (반복문 도중 단어 제거 방지)
    }
}

function tryBackupCore() {
    if (hp > 0 || !perks.backup || backupUsed) return;
    backupUsed = true;
    setRawMaxHp(Math.ceil(rawMaxHp * 0.5), false);
    hp = maxHp;
    reviveMs = 2000;
    game.classList.add("invuln");
    showDamagePopup("💾 백업 코어!", "heal");
    message.innerText = "💾 백업 코어 발동! 최대 체력이 절반이 되었지만 부활했습니다. (2초간 무적)";
}

function loseHpTrue(damage) {
    perkCountAttacked();
    if (testGodMode) {
        showDamagePopup("🛡 테스트 무적", "block");
        return 0;
    }
    if (reviveMs > 0) {
        showDamagePopup("🛡 무적!", "block");
        return 0;
    }
    hp = Math.max(0, hp - damage);
    if (abilityLevels.revenge > 0 && damage > 0) revengePending = true;
    tryBackupCore();
    const flash = document.getElementById("damageFlash");
    flash.classList.remove("active");
    void flash.offsetWidth;
    flash.classList.add("active");
    showDamagePopup("-" + damage + "!");
    return damage;
}

function loseHp(damage) {
    perkCountAttacked();
    if (testGodMode) {
        showDamagePopup("🛡 테스트 무적", "block");
        return 0;
    }
    if (invulnMs > 0 || reviveMs > 0) {
        showDamagePopup("🛡 무적!", "block");
        return 0;
    }
    if (damage > 0 && startShieldBlock()) return 0; // 시작 능력 '유일한 의지'
    // 완벽의 편린: 입력 성공으로 쌓인 회피 확률
    if (perks.perfect && perkDodge > 0 && Math.random() < perkDodge) {
        perkDodge = 0;
        showDamagePopup("회피!", "block");
        return 0;
    }
    // 예지의 편린: 보호막이 깨지고 단어 1개를 입력한 것으로 판정 (다음 틱에 처리)
    if (perks.fore && perkShield) {
        perkShield = false;
        perkShieldPending = true;
        game.classList.remove("shielded");
        setBarrier(false, true);
        showDamagePopup("🔰 보호막!", "block");
        return 0;
    }
    // 정화의 호흡: 보호막이 다음 피해 1회를 막는다
    if (breathShield) {
        breathShield = false;
        game.classList.remove("breathed");
        showDamagePopup("🌬 호흡 보호막!", "block");
        return 0;
    }
    // 불가능의 사고와 실현의 저주: 받는 피해 증가 (이번 보스전 동안)
    damage *= 1 + incomingDamageBonus;
    damage *= impossibleDefenseFactor(); // 불가능의 사고와 실현: 방어 중 받는 피해 50% 감소
    // 회피: 받는 피해 감소
    damage = Math.round(damage * (1 - 0.1 * abilityLevels.evade) * (1 + 0.1 * riskLevels.vulnerable) * 100) / 100;
    damage = hvIncoming(damage); // 뒤틀린 천국의 연민: 낙인(+20%)·보호막
    if (damage <= 0) return 0;
    hp = Math.max(0, hp - damage);
    if (abilityLevels.revenge > 0 && damage > 0) revengePending = true;
    tryBackupCore();
    const flash = document.getElementById("damageFlash");
    flash.classList.remove("active");
    void flash.offsetWidth; // 애니메이션 재시작
    flash.classList.add("active");
    showDamagePopup("-" + fmt(damage) + "!");
    if (perks.shield) {
        invulnMs = 2000;
        game.classList.add("invuln");
    }
    return damage;
}

// 레벨에 따른 공격력

function getDamageMultiplier() {
    const comboBonus = abilityLevels.precision > 0 ? 0.1 * combo : 0;
    // 극한 돌파: 잃은 체력 비율에 비례(0% → 0, 70% 이상 → 최대 +40%)
    const crisis = abilityLevels.crisis > 0
        ? 0.4 * Math.min(1, Math.max(0, 1 - hp / maxHp) / 0.7) : 0;
    return startDeathDefyMult() * (1 + 0.05 * abilityLevels.mind + 0.1 * abilityLevels.stance +
            0.2 * abilityLevels.blood + comboBonus + crisis) *
        Math.pow(0.95, riskLevels.weakAttack);
}

function getAttackPower() {
    if (testAttack9999) return 9999;
    // 레벨 1 기준 5, 레벨업마다 +LEVEL_ATTACK_GAIN, 이후 주는 피해 배율 적용
    const base = (5 + (level - 1) * LEVEL_ATTACK_GAIN + commonAtkBonus + startAtkBonus + (perks.ash ? perkAsh : 0)) *
        (perks.session ? 1.5 : 1) * hardshipAtkMult();
    return Math.max(1, base * getDamageMultiplier() * hvOutMult());
}

// ====================================
// 경험치 보상
// ====================================

function getWordXP(word) {

    if (word.noXp || (regretRun && regretRun.noReward)) return 0;

    if (word.isCommanderMinion) return 0;

    if (word.type === "elite") {

        // 현재 레벨에서 요구하는 경험치 전체(한 레벨 분량)를 지급
        return getRequiredXP();
    }

    if (word.type === "boss") {
        return 0; // 보스는 경험치 대신 고유 보상을 준다
    }

    return 5;
}

// ====================================
// 점수 보상
// ====================================

function getWordScore(word) {
    if (word.noXp || (regretRun && regretRun.noReward)) return 0;
    return word.attemptDifficulty || 0;
}

// ====================================
// 피해 처리
// ====================================

const REROLL_ON_EXTRA_DAMAGE = false;

 // true면 추가 피해를 받아도 단어가 바뀐다

// direct=true: 플레이어가 단어를 직접 입력한 '공격'. false: 능력 등으로 준 '피해'.
function damageWord(index, damage, direct = false) {
    if (index < 0 || index >= fallingWords.length) return null;

    let word = fallingWords[index];

    // 침몰한 결핍의 파도: 분신은 체력이 없고, 입력 자체가 행동이다
    if (word.waveClone) return waveClonePoke(word, direct);

    // 뒤틀린 천국의 연민: 유형별 피해 보정/회피
    if (word.heavenWord || word.specialBoss === "heaven") {
        const hb = heavenBeforeDamage(word, damage, direct);
        if (hb.result) return hb.result;
        damage = hb.damage;
    }

    // 방패 병사: 직접 공격으로만 피해를 받는다
    if (word.isWall && !direct) {
        return { alive: true, damage: 0, protected: true, immune: true };
    }
    if (word.isCommanderMinion || word.type === "boss") {
        if (!canDamageCommanderTarget(word)) {
            const cancelled = direct && word.isCommanderMinion && cancelCommanderAttack(word);
            return { alive: true, damage: 0, protected: true, cancelled };
        }
    }
    // 전뇌적 유희의 사역: 반사 구간에 직접 공격하면 피해 없이 역공당한다
    if (direct && word.reflecting) {
        return { alive: true, damage: 0, reflected: true };
    }
    // 전뇌적 유희의 사역: 공격 대기 시간이 50% 이상 남았을 때 직접 공격하면 패링
    if (direct && word.specialBoss === "brain" && word.telegraph &&
        word.telegraph.left >= word.telegraph.duration * 0.5) {
        damage *= 2;
        word.parried = true;
        word.bs.attackClock = 0;
        cancelTelegraph(word);
        word.stunMs = 2000;
        word.element.classList.add("stunned");
        showDamagePopup("⚔ 패링!", "heal");
    }
    // 침몰한 결핍의 파도: 보호막 / 상태 이상 / 방어 태세 처리
    if (word.specialBoss === "wave") {
        const w = waveBeforeDamage(word, damage, direct);
        if (w.result) {
            if (direct) rerollWord(word);
            return w.result;
        }
        damage = w.damage;
    }
    if (direct) {
        word.attemptDifficulty += getWordDifficulty(word.text);
    }

    // 민첩: 50% 확률로 공격 회피
    if ((word.type === "elite" || word.eliteTrait) && word.gimmick === "agile" &&
        Math.random() < 0.5) {
        if (direct) rerollWord(word); // 회피해도 단어는 소모
        return { alive: true, damage: 0, dodged: true };
    }

    // 불가능의 사고와 실현: 예지(첫 공격 방어) / 완벽(회피) 패시브
    if (word.specialBoss === "impossible" && !word.bs.formless) {
        const defended = impossibleDefend(word, damage, direct);
        if (defended) {
            if (direct) rerollWord(word); // 방어/회피해도 단어는 소모
            return defended;
        }
    }

    // 보호막 단어: 첫 피해를 무효화
    if (word.ward && damage > 0) {
        word.ward = false;
        word.element.classList.remove("warded");
        if (word.labelParts) {
            word.labelParts = word.labelParts.filter(p => !p.includes("보호막"));
            setWordLabel(word, word.labelParts.join(" · "));
        }
        if (direct) rerollWord(word);
        showDamagePopup("🛡 보호막!", "block");
        return { alive: true, damage: 0, waveMsg: "🛡 보호막이 공격을 막았습니다!" };
    }

    // 외골격 보호: 단어가 처음 받는 피해 감소
    if (!word.firstHitTaken) {
        word.firstHitTaken = true;
        damage *= 1 - Math.min(1, 0.5 * riskLevels.exoskeleton);
        // 날카로운 첫 타
        damage *= 1 + 0.30 * abilityLevels.firstStrike;
    }

    // 디스켓: 저장된 남은 피해를 직접 공격에 더한다 (다른 증감 영향 없음)
    if (perks.diskette && direct && diskStored > 0 && !word.isWall) {
        damage += diskStored;
        diskStored = 0;
    }

    // 둔한 추가타: 직접 공격이 아닌 추가 피해 감소
    if (!direct && riskLevels.dullExtra > 0) damage *= Math.pow(0.75, riskLevels.dullExtra);
    // 무리 짓기: 주변 단어 수만큼 받는 피해 감소
    if (riskLevels.herd > 0 && word.type !== "boss") {
        const near = fallingWords.filter(o => o !== word && o.type !== "boss" && !o.pausedByBoss &&
            Math.hypot(o.x - word.x, o.y - word.y) <= 100).length;
        damage *= 1 - Math.min(0.5, 0.03 * riskLevels.herd * near);
    }
    // 안전장치: 한 번의 피해로 최대 체력의 일정 비율 이상 깎이지 않음
    if (riskLevels.safeguard > 0 && word.type !== "boss" && !word.isCommanderMinion) {
        damage = Math.min(damage, word.maxHp * Math.max(0.2, 0.6 - 0.05 * riskLevels.safeguard));
    }
    if (damage > 0) word.idleMs = 0;

    playerDealtLog += Math.max(0, damage);

    // 불가능의 사고와 실현: 형태가 있는 동안은 피해를 형태에 저장한다
    if (word.specialBoss === "impossible" && !word.bs.formless) {
        storeImpossibleDamage(word, damage, direct);
    } else {
        word.hp -= damage;
    }

    // 공격을 준비 중인 병사를 직접 공격하면 해당 공격 예약을 취소한다.
    if (direct && silentCommanderState &&
        (word.isCommanderMinion || word.specialBoss === "silentCommander")) {
        silentCommanderState.pendingAttacks =
            silentCommanderState.pendingAttacks.filter(item => item.word !== word);
        word.attackPending = false;
        word.element.classList.remove("attack-ready");
        removeAttackRing(word);
        if (word.specialBoss === "silentCommander") {
            silentCommanderState.commanderNextAttack =
                silentCommanderState.elapsed + 1000;
        }
    }

    // 뒤틀린 천국의 연민: 유형 격파 / 유형별 피해 반응
    if (word.specialBoss === "heaven") {
        const ha = heavenAfterDamage(word, damage, direct);
        if (ha) return ha;
    }

    // 처형: 피해를 받고 남은 체력이 기준 이하인 일반 단어는 즉시 처치
    if (word.hp > 0 && abilityLevels.execute > 0 && damage > 0 && word.type === "normal" &&
        !word.isCommanderMinion && !word.waveClone && !word.isWall) {
        const th = [0.1, 0.15, 0.2][Math.min(abilityLevels.execute, 3) - 1];
        if (word.hp <= word.maxHp * th) {
            word.hp = 0;
            showDamagePopup("⚔ 처형!", "heal");
        }
    }

    // 두 번째 목숨: 처치될 때 확률로 체력 30%로 한 번 부활 (부활 전 경험치·점수 무효)
    if (word.hp <= 0 && riskLevels.secondLife > 0 && !word.revived &&
        (word.type === "normal" || word.type === "elite") &&
        !word.isCommanderMinion && !word.waveClone && !word.isWall &&
        !word.regretSummon && !word.regretTrial &&
        Math.random() < Math.min(0.5, 0.05 * riskLevels.secondLife)) {
        word.revived = true;
        word.hp = Math.max(1, Math.ceil(word.maxHp * 0.3));
        word.attemptDifficulty = 0;
        word.poison = null;
        word.element.classList.remove("poisoned");
        word.element.classList.add("revived");
        showDamagePopup("💀 부활!", "block");
        if (direct) rerollWord(word);
        updateWordHealth(word);
        return { alive: true, damage: damage, revived: true };
    }

    if (word.hp <= 0) {
        // 디스켓: 처치 후 남은 피해 저장
        if (perks.diskette && word.type !== "boss") {
            const over = -word.hp;
            if (over > 0) {
                diskStored += over;
                showDamagePopup("💾 +" + fmt(over), "heal");
            }
        }
        // 푸르가토리움: 4.5% 확률로 자리에 남아 다른 단어를 공격
        if (perks.purgatory && word.type !== "boss" && Math.random() < 0.045) {
            spawnPurgatoryGhost(word);
        }
        return removeWord(index);
    }

    // 광전사 보상: 피해를 받으면 0.12초 동안 행동하지 않는다
    if (perks.berserk) {
        word.stunMs = Math.max(word.stunMs || 0, 120);
        word.element.classList.add("stunned");
    }

    // 빙결: 피해를 받으면 1초간 이동 속도 감소
    if (abilityLevels.freeze > 0 && damage > 0) {
        word.slowMs = 1000;
        word.element.classList.add("frozen");
    }

    // 일반/엘리트/보스/지휘관 병사 모두 같은 난이도의 다음 단어로 교체
    if (direct || REROLL_ON_EXTRA_DAMAGE) {
        rerollWord(word);
    }

    // 중독: 직접 공격으로 피해를 준 단어가 지속 피해를 받는다
    if (direct && abilityLevels.poison > 0 && damage > 0) {
        word.poison = { left: 3000, acc: 0, dps: getAttackPower() * 0.2 * abilityLevels.poison };
        word.element.classList.add("poisoned");
    }

    updateWordHealth(word);
    const parried = !!word.parried;
    word.parried = false;
    return { alive: true, damage: damage, parried };
}

// 현재 피해를 받을 수 있는 단어인가 (추가 피해 대상 선정용)
function canTakeDamage(word, direct = false) {
    if (!fallingWords.includes(word)) return false;
    if (word.element.style.display === "none") return false;
    if (word.isWall && !direct) return false;
    if ((word.isCommanderMinion || word.type === "boss") &&
        !canDamageCommanderTarget(word)) return false;
    return true;
}

function registerResult(result) {
    if (result && !result.alive) {
        score += Math.round(getWordScore(result) * ascScoreMult());
        let gotXp = getWordXP(result);
        // 안개 극복 보상: 화면 상단 33%에서 처치하면 경험치 증가
        if (hardshipCount.fog > 0 && result.y < game.clientHeight * 0.33) gotXp *= hardshipFogXpMult();
        rewardXP += gotXp;
        // 흡수: 단어를 일정 수 처치할 때마다 체력 회복
        if (abilityLevels.absorb > 0) {
            absorbKills++;
            const need = abilityLevels.absorb >= 2 ? 7 : 10;
            while (absorbKills >= need) {
                absorbKills -= need;
                const h = rollHeal(1);
                if (hp < maxHp && h > 0) {
                    hp = Math.min(maxHp, hp + h);
                    showDamagePopup("+" + h, "heal");
                }
            }
        }
        if (perks.ash && ++perkAshKills >= 6) {
            perkAshKills = 0;
            perkAsh++;
            showDamagePopup("🌫 재 +1", "heal");
        }
        if (result.type === "boss") defeatedBossWords.push(result);
        // 일반/엘리트 단어를 100개 처치할 때마다 보스 등장 (생성된 수가 아니라 처치한 수 기준)
        else if ((result.type === "normal" || result.type === "elite") && !bossActive && !result.noXp &&
                 !result.isCommanderMinion && !result.waveClone && !result.regretSummon && !result.regretTrial &&
                 ++killedCount % 100 === 0) {
            bossPending = true;
        }
        toyOnKill(result);
    }
}

// 능력 등으로 준 추가 피해 (직접 공격이 아님)
function dealExtraDamage(word, damage) {
    const index = fallingWords.indexOf(word);
    if (index < 0) return null;
    const result = damageWord(index, damage, false);
    registerResult(result);
    return result;
}
