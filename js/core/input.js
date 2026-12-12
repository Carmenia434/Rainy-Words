// ====================================
// js/core/input.js — 타자 입력 처리, 콤보
// ====================================

// ====================================
// 타자 공격
// ====================================

let isComposingKorean = false;

typing.addEventListener("compositionstart", () => {
    isComposingKorean = true;
});

typing.addEventListener("compositionend", () => {
    isComposingKorean = false;
    handleTypingInput();
});

typing.addEventListener("input", (e) => {
    // 정밀 타격: 입력 중 글자를 지우면 콤보가 깨진다
    if ((e.inputType && e.inputType.startsWith("delete")) ||
        typing.value.length < lastTypingLength) {
        breakComboByErase();
    }
    lastTypingLength = typing.value.length;
    if (isComposingKorean) return;
    handleTypingInput();
});

typing.addEventListener("keydown", (e) => {
    if ((e.code === "Backspace" || e.code === "Delete") &&
        (typing.value.length > 0 || isComposingKorean)) {
        breakComboByErase();
    }
});

function clearTyping() {
    typing.value = "";
    lastTypingLength = 0;
}

// 지운 경우: 현재 입력은 콤보 불가, 콤보 초기화
function breakComboByErase() {
    comboBroken = true;
    breathCount = 0;
    combo = 0;
    updateStatus();
}

// 잘못된 단어를 입력한 경우: 콤보 초기화(다음 입력부터 새로 시작)
function breakComboByWrongWord() {
    comboBroken = false;
    breathCount = 0;
    combo = 0;
    updateStatus();
}

function handleTypingInput() {
    if (!gameRunning || isComposingKorean) return;

    const inputWord = typing.value.trim();
    if (!inputWord) return;

    // 뒤틀린 천국의 연민: 행동 불가 중에는 입력이 무시된다
    if (heavenLocked()) { clearTyping(); return; }

    // 쓰러진 아군 병사 복구 입력
    const downed = allies.find(a => a.disabled && a.text === inputWord);
    if (downed) {
        clearTyping();
        comboBroken = false;
        progressAllyRevive(downed);
        return;
    }

    if (waveHandleInput(inputWord)) return;
    if (impossibleHandleInput(inputWord)) return;
    if (heavenHandleInput(inputWord)) return;
    if (partyHandleInput(inputWord)) return;

    const exactIndex = fallingWords.findIndex(word =>
        word.text === inputWord &&
        (!bossActive || word.type === "boss" || word.isCommanderMinion ||
         word.regretSummon || word.regretTrial || word.heavenWord)
    );
    if (exactIndex === -1) {
        // 단어가 공격으로 바뀐 뒤 남은 이전 입력을 자동으로 비움
        const stillPossible = fallingWords.some(word =>
            word.text.startsWith(inputWord)
        ) || allies.some(a => a.disabled && a.text.startsWith(inputWord))
            || waveChipPossible(inputWord) || impossibleChipPossible(inputWord) || heavenChipPossible(inputWord) || partyPossible(inputWord);
        if (!stillPossible) {
            heavenOnTypo();
            if (riskLevels.typoPenalty > 0) typoMs = 3000;
            clearTyping();
            breakComboByWrongWord();
        }
        return;
    }

    const target = fallingWords[exactIndex];
    heavenOnDirect(target);
    pasOnDirect(target);
    const targetX = target.x;
    const targetY = target.y;
    const targetCY = target.y + target.element.offsetHeight / 2;
    const frenzyBuff = frenzyReady ? 1.5 : 1;
    // 유희성 관망: 직전 입력 후 4.2초 이상 지났다면 이번 공격은 2.1배
    const watchBonus = perks.watch && perkGapMs >= 4200;
    const gapBefore = perkGapMs;
    perkGapMs = 0;
    // 피로 누적: 3초 안에 연속 공격할수록 피해 감소
    let fatigueMult = 1;
    if (riskLevels.fatigue > 0) {
        if (gapBefore < 0 || gapBefore >= 3000) fatigueCount = 0;
        fatigueMult = 1 - Math.min(0.3, 0.01 * riskLevels.fatigue * fatigueCount);
        fatigueCount++;
    }
    const attack = getAttackPower() * frenzyBuff * (watchBonus ? 2.1 : 1) *
        getTargetBonus(target, gapBefore) * fatigueMult;
    if (perks.deep && ++perkDeepCount >= 42) {
        perkDeepCount = 0;
        startDeepWave();
    }

    const dealtBefore = playerDealtLog;
    const result = damageWord(exactIndex, attack, true);
    registerResult(result);
    if (result && !result.alive && perks.thorn) thornFire(targetX, targetCY);
    pasAfter(target);
    thornPunish(target);
    if (result && result.reflected && target.bs && target.bs.phase === 2) {
        // 2페이즈 카운터: 화면이 갈라지며 즉사 (부활 효과는 적용)
        brainCounterKill(target);
    } else if (result && result.reflected) {
        // 반사 구간: 보스에게 피해를 주지 못하고 플레이어가 공격당한다
        const dealt = loseHp(target.attackPower || getEnemyAttackPower() * 2);
        updateStatus();
        message.innerText = "🔁 반사! 역으로 공격당했습니다! 체력 -" + fmt(dealt);
        breakComboByWrongWord();
    } else if (result && result.alive && result.waveMsg) {
        message.innerText = result.waveMsg;
    } else if (result && result.alive && result.blocked) {
        message.innerText = "🛡 예지의 형태가 공격을 방어했습니다!" +
            (result.counter ? " 반격! 체력 -" + fmt(result.counter) : "");
    } else if (result && result.alive) {
        message.innerText = result.cancelled
            ? "🛑 공격 취소! 피해는 주지 못했지만 병사의 공격을 끊었습니다."
            : result.protected
            ? (target.type === "boss"
                ? "기사가 살아 있어 지휘관을 공격할 수 없습니다!"
                : "일반 병사가 남아 있어 다른 적을 공격할 수 없습니다!")
            : result.dodged
                ? (target.type === "boss"
                    ? "💨 완벽의 형태가 피해를 회피했습니다!"
                    : "💨 민첩 엘리트가 공격을 회피했습니다!")
                : "공격 성공! 피해량 " + fmt(result.damage) +
                  (result.parried ? " ⚔ 패링! 전뇌적 유희의 사역이 2초간 행동 불가!" : "");
    } else if (result) {
        message.innerText = result.type.toUpperCase() + " 처치!";
    }

    // 공격이 실제로 적중했을 때만 추가 효과 발동 (방패 병사 공격 제외)
    const hit = result && !(result.protected || result.dodged ||
        result.reflected || result.blocked || result.waveMsg);
    if (result && (result.protected || result.waveNoAttack)) breakComboByWrongWord();
    if (hit) {
        // 정밀 타격: 지우거나 틀리지 않고 성공하면 콤보 +1
        if (abilityLevels.precision > 0 && !comboBroken) combo++;
        // 정화의 호흡: 오타·지우기 없이 7번 연속 입력
        if (abilityLevels.breath > 0) {
            if (!comboBroken && ++breathCount >= 7) {
                breathCount = 0;
                if (!breathShield) {
                    breathShield = true;
                    game.classList.add("breathed");
                    showDamagePopup("🌬 호흡 보호막!", "heal");
                }
            } else if (comboBroken) {
                breathCount = 0;
            }
        }
        comboBroken = false;

        // 폭주: 버프된 공격이었다면 소모, 7번째 입력마다 다음 공격 강화
        if (frenzyReady) {
            frenzyReady = false;
            message.innerText += " 🔥 폭주 x1.5";
        }
        if (abilityLevels.frenzy > 0 && ++frenzyCount >= 7) {
            frenzyCount = 0;
            frenzyReady = true;
        }
        typing.classList.toggle("frenzy", frenzyReady);
    }
    if (hit && !target.isWall) {
        applyAttackExtras(target, targetX, targetY, attack, targetCY);
        startMultiHit(target, attack);
    }
    if (result && !(result.protected || result.reflected || result.waveNoAttack)) {
        lastAttackDealt = playerDealtLog - dealtBefore; // 추가 피해까지 모두 합산
        onTypeSuccess(target, targetX, targetY, hit);
    }

    // 유희성 관망: 모든 적 1.05초 행동 불가
    if (watchBonus && hit) {
        fallingWords.forEach(w => {
            w.stunMs = Math.max(w.stunMs || 0, 1050);
            w.element.classList.add("stunned");
        });
        showDamagePopup("⏳ 유희성 관망! x2.1", "heal");
    }

    // 저돌적 분노: 4번째 공격은 2회 공격으로 판정
    if (perks.rage && hit && ++perkRageCount >= 4) {
        perkRageCount = 0;
        const idx2 = fallingWords.indexOf(target);
        if (idx2 >= 0) {
            const before2 = playerDealtLog;
            const r2 = damageWord(idx2, attack, true);
            registerResult(r2);
            const hit2 = r2 && !(r2.protected || r2.dodged || r2.reflected || r2.blocked || r2.waveMsg);
            if (hit2 && !target.isWall) {
                applyAttackExtras(target, targetX, targetY, attack, targetCY);
            }
            if (r2 && !(r2.protected || r2.reflected || r2.waveNoAttack)) {
                lastAttackDealt = playerDealtLog - before2;
                onTypeSuccess(target, targetX, targetY, hit2);
            }
            showDamagePopup("⚔ 2회 공격!", "heal");
        }
    }

    clearTyping();
    flushRewards();
    updateSkillDisplay();
}

// 능력/위험 패널 접기/펼치기 (Tab 키, 머리글 클릭). 입력창 포커스를 빼앗지 않는다.
(function () {
    const panel = document.getElementById("buildPanel");
    if (!panel) return;
    if (window.innerWidth < 1200) panel.classList.remove("open");
    const head = document.getElementById("buildPanelHead");
    head.addEventListener("mousedown", e => e.preventDefault());
    head.addEventListener("click", () => panel.classList.toggle("open"));
    document.addEventListener("keydown", e => {
        if (e.key === "Tab") { e.preventDefault(); panel.classList.toggle("open"); }
    });
})();
