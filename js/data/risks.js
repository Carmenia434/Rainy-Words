// ====================================
// js/data/risks.js — 레벨업 위협 데이터
// ====================================

const risks = [
    {
        id: "strongWords",
        name: "강화된 단어",
        description: "단어 체력 +15% (기본 체력에서 합연산)"
    },
    {
        id: "fastWords",
        name: "재앙의 속도",
        description: "낙하 속도 +10% (합연산)"
    },
    {
        id: "lifeCost",
        name: "생명의 대가",
        description: "최대 체력 -1"
    },
    {
        id: "weakAttack",
        name: "약화된 공격",
        description: "플레이어가 주는 피해 x0.95 (곱연산)"
    },
    {
        id: "dim",
        name: "인지 저하",
        description: "단어 투명도 x0.85 (최대 6회까지만 적용)",
        describe: n => "단어 투명도 x0.85 (" + Math.min(n, 6) + "/6회 적용, 총 x" +
            Math.pow(0.85, Math.min(n, 6)).toFixed(2) + ", 이후 효과 없음)"
    },
    {
        id: "exoskeleton",
        name: "외골격 보호",
        description: "단어가 처음 받는 피해 -50% (합연산)"
    },
    {
        id: "erratic",
        name: "변칙 행동",
        description: "단어가 수직에서 틀어져 이동",
        describe: n => "단어가 생성 위치의 수직에서 " + n + "도 틀어져서 이동 (현재 " + (n - 1) + "도)"
    },
    {
        id: "swarm",
        name: "몰려오는 무리",
        description: "단어 생성 주기 x0.85 (곱연산)",
        describe: n => "단어 생성 주기 x0.85 (총 x" + Math.pow(0.85, n).toFixed(2) + ")"
    },
    {
        id: "regen",
        name: "재생하는 단어",
        description: "피해를 받지 않은 채 3초가 지나면 초당 최대 체력의 1%씩 회복",
        describe: n => "피해를 받지 않은 채 3초가 지나면 초당 최대 체력의 " + n + "% 회복"
    },
    {
        id: "safeguard",
        name: "안전장치",
        description: "한 번의 피해로 최대 체력의 일정 비율 이상 깎이지 않음",
        describe: n => "단어(보스 제외)는 한 번의 피해로 최대 체력의 " + Math.max(20, 60 - 5 * n) + "% 넘게 깎이지 않음"
    },
    {
        id: "secondLife",
        name: "두 번째 목숨",
        description: "처치될 때 확률로 체력 30%로 한 번 부활",
        describe: n => "단어(보스 제외)가 처치될 때 " + Math.min(50, 5 * n) +
            "% 확률로 체력 30%로 한 번 부활 (부활 전에 쌓은 경험치·점수는 사라짐)"
    },
    {
        id: "wardWord",
        name: "보호막 단어",
        description: "일부 단어가 첫 피해를 무효화하는 보호막과 함께 등장",
        describe: n => "단어가 " + Math.min(50, 5 * n) + "% 확률로 첫 피해를 무효화하는 보호막과 함께 등장"
    },
    {
        id: "herd",
        name: "무리 짓기",
        description: "주변에 다른 단어가 있으면 받는 피해 감소",
        describe: n => "반경 100 안의 다른 단어 1개당 받는 피해 -" + (3 * n) + "% (최대 -50%)"
    },
    {
        id: "eliteTrait",
        name: "정예 단어",
        description: "엘리트의 강화 효과를 가진 일반 단어가 등장",
        describe: n => "단어가 " + Math.min(40, 4 * n) +
            "% 확률로 엘리트 강화(철완/민첩/광기/균형)를 가진 일반 단어로 등장 (경험치는 일반 단어와 동일)"
    },
    {
        id: "thorn",
        name: "가시 돋친 글자",
        description: "가시 단어를 직접 공격할 때마다 적 공격력만큼 체력 손실",
        describe: n => "단어가 " + Math.min(30, 3 * n) +
            "% 확률로 가시 단어로 등장. 직접 공격할 때마다 적 기본 공격력만큼 체력을 잃음"
    },
    {
        id: "plunge",
        name: "급강하",
        description: "화면 아래로 갈수록 이동 속도 증가",
        describe: n => "이동 속도 증가: 화면 맨 위 0%에서 중간 지점까지 점차 증가해 최대 +" + (5 * n) + "%"
    },
    {
        id: "fatigue",
        name: "피로 누적",
        description: "쉬지 않고 연속 공격할수록 주는 피해 감소",
        describe: n => "3초 안에 연속 공격할 때마다 주는 피해 -" + n + "%씩 누적 (최대 -30%, 3초 쉬면 초기화)"
    },
    {
        id: "typoPenalty",
        name: "오타 처벌",
        description: "없는 단어를 입력하면 단어들이 빨라짐",
        describe: n => "없는 단어를 입력하면 3초간 모든 단어 이동 속도 +" + (10 * n) + "%"
    },
    {
        id: "frailHeal",
        name: "쇠약한 회복",
        description: "체력 회복량 감소",
        describe: n => "체력 회복량 -" + Math.min(80, 20 * n) + "% (1 회복은 확률로 적용)"
    },
    {
        id: "xpTax",
        name: "경험치 세금",
        description: "얻는 경험치 감소",
        describe: n => "얻는 경험치 -" + Math.min(80, 4 * n) + "%"
    },
    {
        id: "vulnerable",
        name: "취약한 몸",
        description: "받는 피해 증가",
        describe: n => "받는 피해 +" + (10 * n) + "%"
    },
    {
        id: "dullExtra",
        name: "둔한 추가타",
        description: "추가 피해(연쇄·번개 등)가 약해짐",
        describe: n => "직접 공격이 아닌 추가 피해 x0.75 (총 x" + Math.pow(0.75, n).toFixed(2) + ")"
    },
    {
        id: "bleed",
        name: "출혈",
        description: "일정 주기로 체력 1 손실 (1 아래로는 내려가지 않음)",
        describe: n => bleedPeriod(n) + "초마다 체력 1 손실 (체력 1 아래로는 내려가지 않음)"
    },
    {
        id: "fog",
        name: "안개",
        description: "화면 일부가 주기적으로 흐려짐",
        describe: n => "10초마다 화면 일부가 " + (3 + 0.5 * n).toFixed(1) + "초간 안개로 가려짐 (범위 화면 폭의 " +
            Math.min(60, 20 + 5 * n) + "%)"
    },
    {
        id: "blink",
        name: "깜빡이는 단어",
        description: "단어가 주기적으로 잠깐 사라짐",
        describe: n => "단어가 3초마다 " + Math.min(1.5, 0.2 * n).toFixed(1) + "초 동안 사라짐"
    },
    {
        id: "flip",
        name: "거꾸로 쓰기",
        description: "일부 단어가 180도 뒤집혀 표시됨",
        describe: n => "단어가 " + Math.min(40, 3 * n) + "% 확률로 180도 뒤집힌 채 등장 (입력은 그대로)"
    },
    {
        id: "eliteTrain",
        name: "단련된 엘리트",
        description: "엘리트의 체력과 이동 속도 증가",
        describe: n => "엘리트 체력·이동 속도 +" + (10 * n) + "%"
    }
];
