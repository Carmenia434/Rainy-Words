// ====================================
// js/data/startAbilities.js — 시작 능력 (게임 시작 시 3개 중 1개 선택, 위험 없음, 등급: 태초)
// ====================================

const START_ABILITIES = [
    { id: "madShard",  name: "광기의 조각",   description: "공격력 +2, 체력 +2" },
    { id: "memory",    name: "기억 속 유산",   description: "레벨 1 증가, 경험치 획득량 15% 증가" },
    { id: "onlyWill",  name: "유일한 의지",   description: "피해를 3번 막아주는 보호막 획득, 체력 +3" },
    { id: "multiface", name: "다면기",         description: "공격력 -1, 단어 입력 시 무작위 단어에 공격력만큼의 피해 (최대 10)" },
    { id: "deathDefy", name: "사생결단",       description: "공격력 +1, 체력이 낮을수록 주는 피해가 최대 ×1.3배까지 증가" },
    { id: "balanced",  name: "균형 잡힌 계획", description: "공격력 +1, 체력 +1, 경험치 획득량 10% 증가" }
];
