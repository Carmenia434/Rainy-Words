// ====================================
// js/data/abilities.js — 레벨업 능력 데이터, 등급(RARITY), 무한 전용 능력
// ====================================

// ====================================
// 능력 데이터
// ====================================

const CHAIN_RATIOS = [0.5, 0.75, 1.0];

 // 연쇄 폭발 단계별 피해 비율

const RARITY = {
    common: { name: "일반", color: "#e8eef5", weight: 60 },
    rare:   { name: "레어", color: "#4aa8ff", weight: 30 },
    epic:   { name: "에픽", color: "#ffd23f", weight: 10 }
};

const abilities = [
    // ---------- 일반 ----------
    { id: "greed", name: "탐욕의 계약", rarity: "common", max: 5,
      describe: n => "얻는 경험치 +20% (총 +" + (n * 20) + "%)" },
    { id: "time", name: "시간 왜곡", rarity: "common", max: 6,
      describe: n => "낙하 속도 -15% (총 -" + (n * 15) + "%)" },
    { id: "freeze", name: "빙결", rarity: "common", max: 3,
      describe: n => "단어가 피해를 받으면 1초간 이동 속도 -" + (5 * n) + "%" },
    { id: "evade", name: "회피", rarity: "common", max: 3,
      describe: n => "받는 피해 -" + (10 * n) + "%" },
    { id: "quick", name: "속필 숙련", rarity: "common", max: 5,
      describe: n => "직전 공격 후 1초 안에 다시 공격하면 피해 +" + (8 * n) + "%" },
    { id: "fit", name: "적재적소", rarity: "common", max: 5,
      describe: n => "대상 단어의 글자 1개당 주는 피해 +" + (3 * n) + "% (4글자 단어 +" + (12 * n) + "%)" },
    { id: "firstStrike", name: "날카로운 첫 타", rarity: "common", max: 6,
      describe: n => "단어가 처음 받는 피해 +" + (15 * n) + "%" },
    { id: "floor", name: "바닥 감속", rarity: "common", max: 1,
      describe: n => "단어의 이동 속도가 화면 맨 위 0%에서 맨 아래 -20%까지 위치에 비례해 감소" },
    { id: "bandage", name: "붕대", rarity: "common", max: 10,
      describe: n => (40 - 2 * n) + "초마다 체력 1 회복" },
    // ---------- 레어 ----------
    { id: "absorb", name: "흡수", rarity: "rare", max: 2,
      describe: n => "단어 " + (n === 1 ? 10 : 7) + "개를 처치할 때마다 체력 1 회복" },
    { id: "link", name: "연결 반응", rarity: "rare", max: 3,
      describe: n => "공격 시 가장 가까운 단어 " + n +
        "개에 연쇄 피해 (앞 단어 피해의 85%, 한 번 맞은 단어는 제외)" },
    { id: "precision", name: "정밀 타격", rarity: "rare", max: 1,
      describe: n => "지우거나 오타 없이 단어를 입력하면 콤보 +1, 콤보당 주는 피해 +10% (지우기/오타 시 콤보 초기화)" },
    { id: "frenzy", name: "폭주", rarity: "rare", max: 1,
      describe: n => "7번째 단어 입력마다 다음 공격의 피해 x1.5" },
    { id: "poison", name: "중독", rarity: "rare", max: 4,
      describe: n => "직접 공격으로 피해를 준 단어가 3초간 초당 공격력의 " + (10 * n) + "%를 지속 피해로 받음" },
    { id: "execute", name: "처형", rarity: "rare", max: 3,
      describe: n => "피해를 받은 뒤 남은 체력이 최대 체력의 " + [10, 15, 20][n - 1] + "% 이하인 일반 단어를 즉시 처치" },
    { id: "lightning", name: "번개", rarity: "rare", max: 3,
      describe: n => (n === 1 ? 7 : 5) + "번 공격마다 무작위 단어 " + (n >= 3 ? 5 : 3) + "개에 공격력 x1 피해" },
    { id: "breath", name: "정화의 호흡", rarity: "rare", max: 1,
      describe: n => "오타·지우기 없이 7번 연속 입력하면 다음 피해 1회를 막는 보호막 (최대 1개)" },
    { id: "crisis", name: "위기 대응", rarity: "rare", max: 1,
      describe: n => "잃은 체력에 비례해 주는 피해 증가 (잃은 체력 0%에서 +0%, 70% 이상에서 최대 +40%)" },
    { id: "mark", name: "사냥감 표식", rarity: "rare", max: 1,
      describe: n => "엘리트·보스에게 주는 피해 +25%" },
    // ---------- 에픽 ----------
    { id: "chain", name: "연쇄 폭발", rarity: "epic", max: 3,
      describe: n => "공격한 단어 주변(반경 " + (95 + (n - 1) * 25) +
        ")에 준 피해의 " + Math.round(CHAIN_RATIOS[n - 1] * 100) + "% 광역 피해" },
    { id: "lastStand", name: "최후의 보루", rarity: "epic", max: 5,
      describe: n => "화면 아래 33%의 단어에 0.5초마다 공격력의 " + (5 * n) + "% 피해" },
    { id: "blood", name: "피의 계약", rarity: "epic", max: 5,
      describe: n => "최대 체력이 모든 계산 후 최종적으로 x" + (1 - 0.1 * n).toFixed(1) +
        ", 주는 피해 +" + (20 * n) + "% (총)" },
    { id: "revenge", name: "복수의 불꽃", rarity: "epic", max: 1,
      describe: n => "피격당해 체력을 잃으면 화면의 모든 단어에 공격력 x1.5 피해" },
    { id: "timeThief", name: "시간 도둑", rarity: "epic", max: 1,
      describe: n => "40초마다 3초간 모든 단어(보스 제외)가 정지" },
    { id: "lvBurst", name: "레벨 폭발", rarity: "epic", max: 1,
      describe: n => "레벨업하는 순간 화면의 모든 단어(보스 제외)에 공격력 x1.5 피해" }
];

// 다른 능력이 모두 최대 단계일 때만 나오는 무한 전용 능력
const INFINITE_ABILITIES = [
    { id: "mind", name: "심신 수행", max: Infinity,
      describe: n => "주는 피해, 최대 체력, 경험치 획득량 +5% (총 +" + (n * 5) + "%)" },
    { id: "stance", name: "전투 태세", max: Infinity,
      describe: n => "주는 피해 +10% (총 +" + (n * 10) + "%)" },
    { id: "charge", name: "긴급 충전", max: Infinity,
      describe: n => "최대 체력 +10%, 최대 체력의 10% 회복" }
];
