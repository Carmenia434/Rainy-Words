// ====================================
// js/core/words.js — 단어 생성·난이도·표시(자모/투명도)·리롤, 일반/엘리트 단어 생성
// ====================================

// ====================================
// 한글 단어 난이도 계산
// ====================================

function getWordDifficulty(word) {
    const complexVowels = new Set(["ㅘ", "ㅙ", "ㅚ", "ㅝ", "ㅞ", "ㅟ", "ㅢ"]);
    const shiftVowels = new Set(["ㅒ", "ㅖ"]);
    const doubleConsonants = new Set(["ㄲ", "ㄸ", "ㅃ", "ㅆ", "ㅉ"]);
    const jongseong = [
        "", "ㄱ", "ㄲ", "ㄳ", "ㄴ", "ㄵ", "ㄶ", "ㄷ", "ㄹ", "ㄺ",
        "ㄻ", "ㄼ", "ㄽ", "ㄾ", "ㄿ", "ㅀ", "ㅁ", "ㅂ", "ㅄ", "ㅅ",
        "ㅆ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"
    ];
    const jongClusters = {
        "ㄳ": ["ㄱ", "ㅅ"], "ㄵ": ["ㄴ", "ㅈ"], "ㄶ": ["ㄴ", "ㅎ"],
        "ㄺ": ["ㄹ", "ㄱ"], "ㄻ": ["ㄹ", "ㅁ"], "ㄼ": ["ㄹ", "ㅂ"],
        "ㄽ": ["ㄹ", "ㅅ"], "ㄾ": ["ㄹ", "ㅌ"], "ㄿ": ["ㄹ", "ㅍ"],
        "ㅀ": ["ㄹ", "ㅎ"], "ㅄ": ["ㅂ", "ㅅ"]
    };
    const vowels = [
        "ㅏ","ㅐ","ㅑ","ㅒ","ㅓ","ㅔ","ㅕ","ㅖ","ㅗ","ㅘ","ㅙ","ㅚ",
        "ㅛ","ㅜ","ㅝ","ㅞ","ㅟ","ㅠ","ㅡ","ㅢ","ㅣ"
    ];
    const initials = [
        "ㄱ","ㄲ","ㄴ","ㄷ","ㄸ","ㄹ","ㅁ","ㅂ","ㅃ","ㅅ",
        "ㅆ","ㅇ","ㅈ","ㅉ","ㅊ","ㅋ","ㅌ","ㅍ","ㅎ"
    ];

    let difficulty = 0;
    for (const ch of Array.from(word)) {
        const code = ch.charCodeAt(0);
        if (code < 0xAC00 || code > 0xD7A3) continue;

        difficulty += 3; // 글자 수 × 3
        const index = code - 0xAC00;
        const vowel = vowels[Math.floor((index % 588) / 28)];
        const finalChar = jongseong[index % 28];
        const initial = initials[Math.floor(index / 588)];

        if (complexVowels.has(vowel)) difficulty += 2;
        else if (shiftVowels.has(vowel)) difficulty += 2;
        else difficulty += 1;

        if (finalChar) {
            difficulty += jongClusters[finalChar]
                ? jongClusters[finalChar].length : 1;
        }
        if (doubleConsonants.has(initial)) difficulty += 2;
        if (doubleConsonants.has(finalChar)) difficulty += 2;
    }
    return difficulty;
}

// ====================================
// 랜덤 단어
// ====================================

const WORD_DIFFICULTY_PER_BOSS = 2;

 // 보스 1회 처치당 목표 난이도 증가량

// 괴이 왜곡: 낱말(글자) 하나하나가 0.5% 확률로 기이한 글자로 바뀐다
const BROKEN_CHANCE = 0.005;

function breakSyllables(text) {
    let out = "";
    for (const ch of text) {
        const c = ch.charCodeAt(0);
        if (c >= 0xAC00 && c <= 0xD7A3 && Math.random() < BROKEN_CHANCE) {
            out += String.fromCharCode(0xAC00 + Math.floor(Math.random() * 11172));
        } else {
            out += ch;
        }
    }
    return out;
}

function randomWord(previous = "", tierOffset = 0, excluded = new Set()) {
    const w = randomWordBase(previous, tierOffset, excluded);
    return threats.brokenWord ? breakSyllables(w) : w;
}

function randomWordBase(previous = "", tierOffset = 0, excluded = new Set()) {
    let available = words.filter(w => w !== previous && !excluded.has(w));
    if (available.length === 0) available = [...words];

    // 보스를 처치할 때마다 단어 난이도가 한 단계씩 상승
    const target = Math.min(34, 5 + ascWordDiff() + (bossesDefeated + tierOffset) * WORD_DIFFICULTY_PER_BOSS);
    const ranked = available.map(text => ({
        text,
        difficulty: getWordDifficulty(text)
    }));
    let candidates = ranked.filter(item =>
        item.difficulty >= target - 2 &&
        item.difficulty <= target + 5
    );

    if (candidates.length === 0) {
        const closest = Math.min(...ranked.map(item =>
            Math.abs(item.difficulty - target)
        ));
        candidates = ranked.filter(item =>
            Math.abs(item.difficulty - target) === closest
        );
    }
    return candidates[Math.floor(Math.random() * candidates.length)].text;
}

// ====================================
// 엘리트 등장 확률
// ====================================

function getEliteChance() {

    let chance = 1.3;

    if (elitePity >= 50) {

        chance += (elitePity - 50) * 3;
    }

    return Math.min(100, chance);
}

// ====================================
// 스테이지 계산
// ====================================

function updateStage() {

    let newStage =
        Math.floor((spawnedCount - 1) / STAGE_WORDS) + 1;

    let paused = false;

    if (newStage !== stage) {

        const prevMode = stageMode;

        stage = newStage;

        message.innerText =
            "STAGE " + stage + " 진입!";

        paused = stageTransition(prevMode);
    }

    updateStatus();
    updateStageFx();

    return paused;
}

// ====================================
// 단어 생성
// ====================================

function createWord() {

    if (!gameRunning || bossActive) return;

    // 쌍둥이 습격: 4번째 생성마다 단어가 1개 더 등장 (생성률 x1.25)
    twinCounter++;
    const batch = threats.doubleSpawn && twinCounter % 4 === 0 ? 2 : 1;
    let prevX = null;

    for (let k = 0; k < batch; k++) {
        if (!gameRunning || bossActive) break;
        spawnOneWord();
        regretAfterSpawn();

        // 같은 틱에 생성된 단어끼리는 가로로 떨어뜨려 놓는다
        const last = fallingWords[fallingWords.length - 1];
        if (last && !bossActive) {
            if (prevX !== null && Math.abs(last.x - prevX) < 110) {
                const w = game.clientWidth;
                last.x = prevX < w / 2
                    ? Math.min(w - 20, prevX + 110 + Math.random() * 40)
                    : Math.max(20, prevX - 110 - Math.random() * 40);
                last.element.style.left = last.x + "px";
            }
            prevX = last.x;
        }
    }

    updateSkillDisplay();
    updateStatus();
}

function spawnOneWord() {

    spawnedCount++;

    // 새 스테이지 진입으로 평시/고난 선택 화면이 뜨면, 선택 후 이 단어를 다시 등장시킨다
    if (updateStage()) { spawnedCount--; return; }

    // 엘리트 확률 판정
    let chance = getEliteChance();

    let isElite = Math.random() * 100 < chance;

    if (isElite) {

        elitePity = 0;

        createElite();

    } else {

        // 일반 단어가 등장하면 스택 증가
        elitePity++;

        createNormalWord();
    }
}

// ====================================
// 단어 체력 계산
// ====================================

function getBaseWordHP() {

    let hpValue = 10 + (gameDifficulty() - 1) * 3;
    hpValue *= ascStatMult();   // 승천 공통: 스테이지마다 체력 증가

    hpValue *= 1 + 0.15 * riskLevels.strongWords;
    if (hardshipOn("stim")) hpValue *= 2.5;   // 고난: 촉진

    return Math.ceil(hpValue);
}

// ====================================
// 단어 생성 공통 함수
// ====================================

function createWordObject(name, type, hpValue) {

    const element = document.createElement("div");

    element.className = "word " + type;

    const nameElement = document.createElement("div");
    nameElement.innerText = displayText(name);

    const typeElement = document.createElement("div");
    typeElement.className = "word-type";


    const bar = document.createElement("div");
    bar.className = "word-hp";

    const fill = document.createElement("div");
    fill.className = "word-hp-fill";

    bar.appendChild(fill);

    const hpText = document.createElement("div");
    hpText.className = "word-hp-text";

    element.appendChild(typeElement);
    element.appendChild(nameElement);
    element.appendChild(bar);
    element.appendChild(hpText);

    let x = 10 + Math.random() *
        Math.max(0, game.clientWidth - 20);

    element.style.left = x + "px";
    element.style.top = "0px";

    game.appendChild(element);

    let word = {
        text: name,
        type: type,
        element: element,
        x: x,
        y: 0,
        hp: hpValue,
        maxHp: hpValue,
        attackPower: getEnemyAttackPower(),
        attemptDifficulty: 0,
        fill: fill,
        hpText: hpText,
        regenCounter: 0,
        gimmick: null,
        nameElement: nameElement
    };

    fallingWords.push(word);

    // 라벨 자리에는 종류 표시 대신 '다음 단어'를 50% 투명도로 보여준다.
    word.labelText = type === "elite" ? "ELITE" : (type === "boss" ? "BOSS" : "");
    word.nextText = pickNextText(word);
    refreshWordLabel(word);
    applyWordOpacity(word);

    updateWordHealth(word);

    return word;
}

// 전뇌적 유희의 사역: 단어를 자모로 분리해서 보여준다 (입력은 원래 단어 그대로)
let jamoMode = false;

const JAMO_INIT = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ".split("");

const JAMO_VOWEL = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ".split("");

const JAMO_FINAL = ["", "ㄱ", "ㄲ", "ㄳ", "ㄴ", "ㄵ", "ㄶ", "ㄷ", "ㄹ", "ㄺ", "ㄻ",
    "ㄼ", "ㄽ", "ㄾ", "ㄿ", "ㅀ", "ㅁ", "ㅂ", "ㅄ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅊ",
    "ㅋ", "ㅌ", "ㅍ", "ㅎ"];

function disassemble(text) {
    return Array.from(text).map(ch => {
        const c = ch.charCodeAt(0);
        if (c < 0xAC00 || c > 0xD7A3) return ch;
        const i = c - 0xAC00;
        return JAMO_INIT[Math.floor(i / 588)] +
            JAMO_VOWEL[Math.floor((i % 588) / 28)] + JAMO_FINAL[i % 28];
    }).join("");
}

function displayText(text) {
    return jamoMode ? disassemble(text) : text;
}

function refreshAllWordText() {
    fallingWords.forEach(w => {
        w.element.children[1].innerText = displayText(w.text);
        refreshWordLabel(w);
    });
    allies.forEach(updateAllyDisplay);
}

function currentTexts() {
    const used = new Set(fallingWords.map(w => w.text));
    allies.forEach(a => { if (a.text) used.add(a.text); });
    return used;
}

// 같은 난이도 구간에서 지금 단어와 겹치지 않는 다음 단어를 고른다.
function pickNextText(word) {
    const used = currentTexts();
    return randomWord(word.text, word.type === "boss" ? 1 : 0, used);
}

function refreshWordLabel(word) {
    const el = word.element.children[0];
    el.innerHTML = "";
    if (word.labelText) {
        const label = document.createElement("span");
        label.textContent = word.labelText;
        el.appendChild(label);
        if (word.nextText) {
            // 엘리트는 형태 아래 줄에 다음 단어를 보여준다
            el.appendChild(word.type === "elite"
                ? document.createElement("br")
                : document.createTextNode(" · "));
        }
    }
    if (word.nextText) {
        const next = document.createElement("span");
        next.className = "next-word";
        next.textContent = displayText(word.nextText);
        el.appendChild(next);
    }
}

function setWordLabel(word, text) {
    word.labelText = text;
    refreshWordLabel(word);
}

// 단어 투명도: 암살자 기본 투명도 x 인지 저하
function getWordOpacityFactor() {
    return Math.max(0.1, Math.pow(0.85, Math.min(riskLevels.dim, 6)));
}

function applyWordOpacity(word) {
    const o = (word.baseOpacity || 1) * getWordOpacityFactor();
    for (let i = 0; i < 4; i++) {
        word.element.children[i].style.opacity = o === 1 ? "" : String(o);
    }
}

function refreshAllWordOpacity() {
    fallingWords.forEach(applyWordOpacity);
}

// 단어를 직접 공격하면 미리 보여준 다음 단어로 바뀌고, 새 다음 단어를 뽑는다.
function rerollWord(word) {
    word.text = word.nextText || randomWord(word.text, 0, currentTexts());
    word.element.children[1].innerText = displayText(word.text);
    word.nextText = pickNextText(word);
    refreshWordLabel(word);
}

// ====================================
// 일반 단어
// ====================================

function createNormalWord() {

    let hpValue = getBaseWordHP();

    let name = randomWord();

    const w = createWordObject(name, "normal", hpValue);
    decorateNormalWord(w);
}

// ====================================
// 엘리트 단어
// ====================================

function createElite(forcedGimmick = null) {
    // 엘리트도 일반 적과 동일한 단어 풀에서 단어를 가져온다.
    let name = randomWord();
    const gimmicks = ["ironArm", "agile", "madness", "balance"];
    const gimmick = forcedGimmick ||
        gimmicks[Math.floor(Math.random() * gimmicks.length)];

    let hpMultiplier = 1;
    let speedMultiplier = 1;
    if (gimmick === "ironArm") {
        hpMultiplier = 5;
        speedMultiplier = 0.5;
    } else if (gimmick === "agile") {
        speedMultiplier = 1.2;
    } else if (gimmick === "madness") {
        speedMultiplier = 1.1;
    } else if (gimmick === "balance") {
        hpMultiplier = 3;
    }

    // 단련된 엘리트(위협): 체력·이동 속도 증가
    hpMultiplier *= 1 + 0.1 * riskLevels.eliteTrain;
    speedMultiplier *= 1 + 0.1 * riskLevels.eliteTrain;

    if (ascOn(5)) hpMultiplier *= 1.25;   // 승천 5: 엘리트 체력 +25%
    let hpValue = Math.ceil(getBaseWordHP() * hpMultiplier);
    let word = createWordObject(name, "elite", hpValue);
    word.gimmick = gimmick;
    word.speedMultiplier = speedMultiplier;
    word.attackPower = getEnemyAttackPower(gimmick);

    const gimmickNames = {
        ironArm: "철완", agile: "민첩",
        madness: "광기", balance: "균형"
    };
    setWordLabel(word, "ELITE - " + gimmickNames[gimmick]);
    word.element.children[1].classList.add("elite-grad", "elite-" + gimmick);

    showEliteAlert("⚠ 엘리트 등장! " + gimmickNames[gimmick]);
    message.innerText =
        "엘리트 등장! " + name + " (" + gimmickNames[gimmick] + ")";
}

function showEliteAlert(text) {
    const alert = document.getElementById("eliteAlert");
    alert.innerText = text;
    alert.style.display = "block";
    clearTimeout(eliteAlertTimeout);
    eliteAlertTimeout = setTimeout(() => {
        alert.style.display = "none";
    }, 1700);
}

// 보스가 입력받는 단어: 다음 단계(보스 +1 처치)의 일반 단어 수준에서 고른다.
function randomBossWord(previous = "") {
    const used = new Set(fallingWords.map(w => w.text));
    return randomWord(previous, 1, used);
}

// ====================================
// 단어 제거
// ====================================

function removeWord(index) {

    if (index < 0 || index >= fallingWords.length) {
        return null;
    }

    let word = fallingWords[index];

    word.element.remove();

    fallingWords.splice(index, 1);

    return word;
}
