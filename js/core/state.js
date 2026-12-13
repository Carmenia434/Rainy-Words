// ====================================
// js/core/state.js — 전역 상태 변수, 보스 보상 상태(perks), 공통 도구(fmt, shuffle)
// ====================================

// ====================================
// 기본 설정
// ====================================

const game = document.getElementById("game");

const typing = document.getElementById("typing");

const message = document.getElementById("message");

// ====================================
// 게임 상태
// ====================================

let score = 0;

let hp = 5;

let maxHp = 5;

let bossesDefeated = 0;

let usedBossNames = [];
let bossQueue = [];      // 이번 판에 나올 보스 3명 (시작할 때 정해짐)
let twinCounter = 0;     // 쌍둥이 습격: 생성 횟수 카운터
let testBossSpawn = false;
const BOSS_CLEAR_COUNT = 3; // 이 수만큼 보스를 처치하면 게임 클리어

 // 이미 등장한 보스

let level = 1;

let xp = 0;

let stage = 1;

let spawnedCount = 0;
let killedCount = 0;      // 처치한 일반/엘리트 단어 수 (100개마다 보스)
let bossPending = false;  // 100번째 처치 직후 다음 틱에 보스 등장

let elitePity = 0;

let fallingWords = [];

let gameRunning = false;

let gameOver = false;

let bossActive = false;

let bossIntroActive = false;

let bossIntroTimeout = null;

let eliteAlertTimeout = null;

let bossAttackElapsed = 0;

let bossWarningElapsed = 0;

let bossWarningActive = false;

let silentCommanderState = null;

let typingLockTimeout = null;

let spawnTimer;

let animationTimer;

let pendingLevelUps = 0;

const perks = { ally: false, berserk: false, assassin: false, shield: false,
    fore: false, order: false, perfect: false, doubt: false,
    burn: false, flame: false, ash: false, field: false,
    backup: false, session: false, diskette: false, purgatory: false,
    rage: false, evade: false, watch: false, deep: false,
    rewind: false, party: false, script: false, toy: false,
    bless: false, rose: false, thorn: false, pas: false };

let perkRageCount = 0, perkEvadeCount = 0, perkEvadePending = false;

let perkGapMs = -1, perkDeepCount = 0, deepWave = null;

// 보스 보상 능력 상태
let perkShield = false, perkShieldClock = 0, perkShieldPending = false;

let perkOrderCount = 0, perkOrderFirst = null;

let perkDodge = 0;

let perkDoubtCount = 0, perkDoubtDamage = 0;

let perkBurnClock = 0;

let perkAshKills = 0, perkAsh = 0;

let fireFields = [];

let playerDealtLog = 0;

let lastAttackDealt = 0;

 // 직전 직접 공격이 준 피해
let backupUsed = false, reviveMs = 0, diskStored = 0;

let purgatoryGhosts = [];

function setBarrier(on, broke = false) {
    const el = document.getElementById("foreBarrier");
    el.classList.remove("broken");
    el.style.display = on ? "block" : "none";
    if (!on && broke) {
        void el.offsetWidth;
        el.classList.add("broken");
        setTimeout(() => el.classList.remove("broken"), 520);
    }
}

function resetPerkState() {
    setBarrier(false);
    perkShield = false; perkShieldClock = 0; perkShieldPending = false;
    perkOrderCount = 0; perkOrderFirst = null;
    perkDodge = 0;
    perkDoubtCount = 0; perkDoubtDamage = 0;
    perkBurnClock = 0;
    perkAshKills = 0; perkAsh = 0;
    fireFields.forEach(f => f.el.remove());
    fireFields = [];
    playerDealtLog = 0;
    backupUsed = false; reviveMs = 0; diskStored = 0;
    purgatoryGhosts.forEach(g => g.el.remove());
    purgatoryGhosts = [];
    game.classList.remove("shielded");
    perkRageCount = 0; perkEvadeCount = 0; perkEvadePending = false;
    perkGapMs = -1; perkDeepCount = 0;
    if (deepWave) { deepWave.el.remove(); deepWave = null; }
    heavenResetAll();
    heavenPerkReset();
}

let threats = { doubleSpawn: false, brokenWord: false, eliteTrait: false };

let defeatedBossNames = [];

let pendingBossReward = null;

let invulnMs = 0;

let lastStandElapsed = 0;

let rewardXP = 0;

let defeatedBossWords = [];

let allies = [];

function freshAbilityLevels() {
    const o = {};
    abilities.forEach(a => { o[a.id] = 0; });
    INFINITE_ABILITIES.forEach(a => { o[a.id] = 0; });
    return o;
}

function freshRiskLevels() {
    const o = {};
    risks.forEach(r => { o[r.id] = 0; });
    return o;
}

// 정밀 타격 / 폭주 / 흡수 상태
let combo = 0;
let lastFlashHp = null, lastFlashMax = 0; // 회복 효과 판정용

let comboBroken = false;

let frenzyCount = 0;

let frenzyReady = false;

let absorbKills = 0;

let lastTypingLength = 0;

let abilityLevels = freshAbilityLevels();

let riskLevels = freshRiskLevels();

function fmt(n) {
    return Math.round(n * 10) / 10;
}

// ====================================
// 경험치 시스템
// ====================================

// 현재 레벨에서 다음 레벨까지 필요한 경험치

const LEVEL_HP_GAIN = 3;

     // 레벨업당 체력/최대체력 증가
const LEVEL_ATTACK_GAIN = 2;
let commonAtkBonus = 0; // 일반 등급 능력을 고를 때마다 공격력 +1

// 체력 감소. 실제로 입은 피해량을 반환한다(무적이면 0).
let testGodMode = false;

let testNoSpawn = false;

let testAttack9999 = false;

// ====================================
// 무작위 선택 함수
// ====================================

function shuffle(array) {

    let result = [...array];

    for (let i = result.length - 1; i > 0; i--) {

        let j = Math.floor(
            Math.random() * (i + 1)
        );

        [result[i], result[j]] =
        [result[j], result[i]];
    }

    return result;
}
