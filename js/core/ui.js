// ====================================
// js/core/ui.js — 화면 표시: 피해 팝업, 상태창, 능력 목록, 단어/보스 체력바
// ====================================

 // 레벨업당 공격력 증가

function showDamagePopup(text, extraClass = "") {
    const popup = document.createElement("div");
    popup.className = "damagePopup " + extraClass;
    popup.innerText = text;
    popup.style.left = (50 + (Math.random() - 0.5) * 24) + "%";
    game.appendChild(popup);
    setTimeout(() => popup.remove(), 900);
}

// ====================================
// 화면 갱신
// ====================================

function updateNextBoss() {
    const el = document.getElementById("nextBoss");
    if (!el) return;
    if (bossesDefeated >= bossClearCount()) { el.innerText = ""; return; }
    const name = bossQueue[bossesDefeated];
    el.innerText = name ? "다음 보스 (" + (bossesDefeated + 1) + "/" + bossClearCount() + "): " + (ascOn(3) ? "???" : name) : "";
}

function updateStatus() {
    updateNextBoss();

    document.getElementById("score").innerText = score;

    document.getElementById("hp").innerText =
        fmt(hp) + "/" + maxHp;

    document.getElementById("playerHpText").innerText =
        fmt(hp) + " / " + maxHp;
    if (regretFakeShown !== null) {
        document.getElementById("hp").innerText = fmt(regretFakeShown) + "/" + maxHp;
        document.getElementById("playerHpText").innerText = fmt(regretFakeShown) + " / " + maxHp;
    }

    document.getElementById("comboStat").style.display =
        abilityLevels.precision > 0 ? "" : "none";
    document.getElementById("combo").innerText = combo;
    // 플레이어 회복: 초록 화면 효과 (최대 체력 증가로 늘어난 분량은 제외)
    if (typeof lastFlashHp === "number" && gameRunning && !gameOver &&
        (hp - lastFlashHp) > Math.max(0, maxHp - lastFlashMax) + 1e-9) {
        const hf = document.getElementById("healFlash");
        if (hf) { hf.classList.remove("active"); void hf.offsetWidth; hf.classList.add("active"); }
    }
    lastFlashHp = hp; lastFlashMax = maxHp;
    const cb = document.getElementById("comboBanner");
    if (cb) {
        const show = abilityLevels.precision > 0 && combo > 0;
        if (show && cb.dataset.n !== String(combo)) {
            cb.innerText = combo + " Combo!";
            cb.dataset.n = String(combo);
            cb.classList.remove("pop"); void cb.offsetWidth; cb.classList.add("pop");
        }
        if (!show) { cb.innerText = ""; cb.dataset.n = ""; }
    }
    document.getElementById("playerHpFill").style.width =
        Math.max(0, (regretFakeShown !== null ? regretFakeShown : hp) / maxHp * 100) + "%";

    document.getElementById("attack").innerText =
        fmt(getAttackPower());

    document.getElementById("enemyAttack").innerText =
        getEnemyAttackPower();

    document.getElementById("level").innerText = level;

    document.getElementById("difficulty").innerText = gameDifficulty();
    document.getElementById("ascStat").style.display = ascension > 0 ? "" : "none";
    document.getElementById("ascNow").innerText = ascension;
    document.getElementById("stage").innerText = stage +
        (stageMode ? " (고난: " + HARDSHIPS.find(h => h.id === stageMode).name + ")" : "");

    document.getElementById("spawnCount").innerText =
        spawnedCount;

    document.getElementById("xp").innerText = xp;

    document.getElementById("xpNeed").innerText =
        getRequiredXP();

    document.getElementById("xpFill").style.width =
        (xp / getRequiredXP() * 100) + "%";
}

function setBossHud(html) {
    const hud = document.getElementById("bossStatus");
    hud.innerHTML = html;
    hud.style.display = html ? "block" : "none";
}

// ====================================
// 체력 표시
// ====================================

function updateWordHealth(word) {

    let percentage = Math.max(
        0,
        word.hp / word.maxHp * 100
    );

    word.fill.style.width = percentage + "%";

    // 피해(빨강)/회복(초록) 효과
    if (word._lastHp !== undefined && word.element) {
        const cls = word.hp < word._lastHp ? "wordHurt" : (word.hp > word._lastHp ? "wordHeal" : "");
        if (cls) {
            word.element.classList.remove("wordHurt", "wordHeal");
            void word.element.offsetWidth;
            word.element.classList.add(cls);
            clearTimeout(word._flashT);
            word._flashT = setTimeout(() => word.element.classList.remove(cls), 500);
        }
    }
    word._lastHp = word.hp;

    word.hpText.innerText =
        Math.ceil(word.hp) + "/" + word.maxHp;

    if (word.type === "boss") updateBossHeader(word);
}

// 보스별 체력바 색/연출 (css/boss.css의 [data-bb] 규칙과 짝)
function applyBossBarStyle(boss) {
    const alert = document.getElementById("bossAlert");
    let key = boss.specialBoss || "";
    let color = "";
    if (key === "regret") key = boss.regretReal ? "regretReal" : "regretFake";
    if (key === "brain" && boss.bs && boss.bs.phase === 2) key = "brain2";
    if (key === "impossible" && boss.bs) {
        const st = boss.bs;
        color = st.formless ? "#ffffff" : st.forms[st.current].color;
        let sub = document.getElementById("bossSubBars");
        if (sub.children.length !== st.forms.length) {
            sub.innerHTML = st.forms.map(() => "<div class='sub'><i></i></div>").join("");
        }
        const cap = boss.maxHp * IMPOSSIBLE_CAP_RATIO;
        const SUB_ORDER = ["fore", "perfect", "order", "doubt"]; // 빨강, 파랑, 보라, 노랑
        st.forms.forEach((f, i) => {
            const el = sub.children[SUB_ORDER.indexOf(f.id)];
            el.style.setProperty("--sc", f.color);
            el.classList.toggle("cur", !st.formless && i === st.current && !f.banned);
            el.firstChild.style.width = (f.banned ? 0 : Math.max(0, 1 - f.stored / cap) * 100) + "%"; // 남은 형태 체력
        });
    }
    if (key === "wave" && boss.bs) color = WAVE_FORMS[boss.bs.form].color;
    if (key === "heaven" && boss.bs && boss.bs.type) color = HV_INFO[boss.bs.type].color;
    if (alert.dataset.bb !== key) alert.dataset.bb = key;
    if (color) alert.style.setProperty("--bc", color); else alert.style.removeProperty("--bc");
}

// 화면 맨 위 보스 이름 + 체력바
function updateBossHeader(boss) {
    applyBossBarStyle(boss);
    const pct = Math.max(0, boss.hp / boss.maxHp * 100);
    document.getElementById("bossBarFill").style.width = pct + "%";
    document.getElementById("bossBarText").innerText =
        Math.ceil(Math.max(0, boss.hp)) + " / " + boss.maxHp;
}

// ====================================
// 능력 및 위험 표시
// ====================================

function updateSkillDisplay() {

    let display =
        document.getElementById("selectedSkills");

    let html = "";
    if (startAbility) {
        const sa = START_ABILITIES.find(a => a.id === startAbility);
        html += "<strong>시작 능력:</strong><br><span class='skill-tag rar-origin'>" + sa.name + "</span><br>";
    }
    html += "<strong>획득 능력:</strong><br>";

    let count = 0;

    abilities.forEach(item => {

        let lv = abilityLevels[item.id];

        if (lv > 0) {

            html += `
                <span class="skill-tag rar-${item.rarity}">
                    ${item.name} Lv.${lv}
                </span>
            `;

            count++;
        }
    });
    INFINITE_ABILITIES.forEach(item => {
        const lv = abilityLevels[item.id];
        if (lv > 0) {
            html += `<span class="skill-tag rar-inf">${item.name} x${lv}</span>`;
            count++;
        }
    });

    if (count === 0) html += "없음";

    html += "<br><strong>획득 위험:</strong><br>";

    count = 0;

    risks.forEach(item => {

        let lv = riskLevels[item.id];

        if (lv > 0) {

            html += `
                <span class="risk-tag">
                    ${item.name} x${lv}
                </span>
            `;

            count++;
        }
    });

    if (count === 0) html += "없음";

    if (abilityLevels.precision > 0 || abilityLevels.frenzy > 0) {
        html += "<br><strong>상태:</strong> ";
        if (abilityLevels.precision > 0) {
            html += "콤보 " + combo + " (피해 +" + (combo * 10) + "%) ";
        }
        if (abilityLevels.frenzy > 0) {
            html += frenzyReady
                ? "폭주 준비! 다음 공격 x1.5"
                : "폭주 " + frenzyCount + "/7";
        }
        html += "<br>";
    }

    const abSt = [];
    if (abilityLevels.lightning > 0) abSt.push("⚡ 뇌격 " + lightningCount + "/" + (abilityLevels.lightning === 1 ? 7 : 5));
    if (abilityLevels.breath > 0) abSt.push("🌬 호흡 " + breathCount + "/7" + (breathShield ? " (보호막 ✔)" : ""));
    if (abilityLevels.blood > 0) abSt.push("🩸 최대 체력 x" + bloodMult().toFixed(1));
    if (abSt.length > 0) html += "<br><strong>능력 상태:</strong> " + abSt.join(" · ") + "<br>";

    const hsTags = HARDSHIPS.filter(h => hardshipCount[h.id] > 0)
        .map(h => `<span class="skill-tag rar-legacy">${h.name} x${hardshipCount[h.id]} · ${h.after}</span>`);
    if (hsTags.length > 0) html += "<br><strong>고난 보상:</strong><br>" + hsTags.join("");

    html += "<br><strong>보스 보상:</strong><br>";
    const perkNames = { ally: "병사", berserk: "광전사", assassin: "암살자", shield: "방패",
        fore: "예지의 편린" + (perkShield ? " 🔰" : ""),
        order: "질서의 편린 " + perkOrderCount + "/22",
        perfect: "완벽의 편린 " + (perkDodge * 100).toFixed(2) + "%",
        doubt: "의심의 편린 " + perkDoubtCount + "/22",
        burn: "불타는 씨앗", flame: "꺼지지 않는 불꽃",
        ash: "차갑게 식은 재 " + perkAsh, field: "멸화의 화염",
        backup: "백업 코어" + (backupUsed ? " (사용됨)" : ""),
        rage: "저돌적 분노 " + perkRageCount + "/4",
        evade: "회피성 집착 " + perkEvadeCount + "/4",
        watch: "유희성 관망", deep: "심층적 파도 " + perkDeepCount + "/42",
        session: "세션 :: 리스크", diskette: "디스켓 " + fmt(diskStored),
        purgatory: "푸르가토리움",
        rewind: "다시 돌아갈 시간이다!" + (rewindUsed ? " (사용됨)" : ""),
        party: "멈추지 않는 파티야!", script: "이게 바로 멋있는 각본이다!",
        toy: "너희는 장난감이잖아!",
        bless: "상냥한 축복과 은혜", rose: "붉은 장미의 꽃잎", thorn: "가시 돋친 사랑",
        pas: "배척받은 파 드 되" + (pasStacks > 0 ? " " + pasStacks + "/4" : "") };
    const ownedPerks = Object.keys(perks).filter(k => perks[k]);
    const perkTags = ownedPerks.map(k => `<span class="skill-tag rar-legacy">${perkNames[k]}</span>`);
    if (regretRun) regretRun.fakePerks.forEach(n => perkTags.push(`<span class="skill-tag rar-legacy">${n}</span>`));
    html += perkTags.length > 0 ? perkTags.join("") : "없음";
    html += "<br><strong>보스 위험:</strong><br>";
    const threatTags = [];
    if (threats.doubleSpawn) threatTags.push('<span class="risk-tag">추가 습격 (4번째마다 +1)</span>');
    if (threats.brokenWord) threatTags.push('<span class="risk-tag">괴이 왜곡 (깨진 낱말 0.5%)</span>');
    if (threats.eliteTrait) threatTags.push('<span class="risk-tag">정예 단련 (엘리트 강화 단어 25%)</span>');
    if (regretRun && regretRun.fakeThreat) {
        threatTags.push('<span class="risk-tag">' + regretRun.fakeThreat.name + '</span>');
    }
    html += threatTags.length > 0 ? threatTags.join("") : "없음";

    // 화면 옆 고정 패널에도 같은 내용을 보여준다 (아래로 내려가지 않아도 확인 가능)
    const panelBody = document.getElementById("buildPanelBody");
    if (panelBody) {
        panelBody.innerHTML = html;
        const nA = abilities.filter(a => abilityLevels[a.id] > 0).length +
            INFINITE_ABILITIES.filter(a => abilityLevels[a.id] > 0).length;
        const nR = risks.filter(r => riskLevels[r.id] > 0).length +
            ["doubleSpawn", "brokenWord", "eliteTrait"].filter(k => threats[k]).length;
        document.getElementById("buildCount").innerText =
            "능력 " + nA + " · 위험 " + nR + " · 보상 " + Object.keys(perks).filter(k => perks[k]).length;
    }

    html += `
        <br>
        <strong>엘리트 천장 스택:</strong>
        ${elitePity}
        <br>
        <strong>현재 엘리트 확률:</strong>
        ${getEliteChance().toFixed(1)}%
    `;

    display.innerHTML = html;
}
