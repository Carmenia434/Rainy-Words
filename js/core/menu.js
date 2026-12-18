// ====================================
// js/core/menu.js — 메인 화면: 정보 목록(튜토리얼/능력/보스), 환경설정, 데이터 이관
// ====================================

const TUTORIAL = [
    ["기본 조작", "위에서 떨어지는 단어와 같은 단어를 입력창에 입력하면 그 단어를 공격합니다. 단어의 체력을 0으로 만들면 처치하고 경험치와 점수를 얻습니다. 단어가 바닥에 닿으면 체력을 잃고, 체력이 0이 되면 게임 오버입니다."],
    ["레벨업", "경험치가 가득 차면 레벨업합니다. 레벨업할 때마다 체력과 공격력이 오르고, 능력 카드를 한 장 고릅니다. 카드 한 장에는 능력과 그에 따른 위협이 짝지어 있습니다. 같은 부류의 능력과 위협은 함께 나오지 않습니다."],
    ["능력과 위협", "능력은 계속 쌓이며 강해집니다. 위협은 한번 받으면 게임이 끝날 때까지 이어지고, 레벨업할 때마다 점점 겹쳐집니다. 화면 아래 패널(Tab 키로 열고 닫기)에서 지금 가진 능력, 위협, 보상을 볼 수 있습니다."],
    ["엘리트 단어", "가끔 특별한 효과를 가진 엘리트 단어가 나옵니다. 더 단단하거나 빠르고, 보상 경험치도 많습니다."],
    ["보스", "단어를 일정 수 처치하면 보스가 나타납니다. 보스는 저마다 고유한 패턴이 있고, 처치하면 보스 보상(능력)을 하나 고릅니다. 보스를 처치할수록 일반 적도 강해집니다."],
    ["난이도와 스테이지", "처치한 단어 10개마다 난이도가 오르고 단어가 단단하고 빨라집니다. 단어가 50개 등장할 때마다 새 스테이지가 되어, 평시로 진행하거나 고난을 고릅니다. 고난은 이번 스테이지 동안 불리한 조건을 받는 대신, 극복하면 게임이 끝날 때까지 좋은 효과를 얻습니다."],
    ["클리어와 승천", "정해진 수의 보스를 모두 처치하면 게임 클리어입니다. 클리어하면 더 어려운 '승천'이 해금되고, 승천 단계가 높을수록 점수를 더 받습니다."],
    ["저장", "클리어 기록, 정보 목록, 설정은 이 브라우저에만 저장됩니다. 다른 기기에서 이어가려면 '데이터 이관'을 사용하세요."]
];

const RARITY_NAME = { common: "일반", rare: "희귀", epic: "영웅" };

// ---------- 패널 열기/닫기 ----------
let infoTab = "tutorial";
let infoRarity = "all";   // 능력 탭 등급 필터
const RARITY_FILTERS = [["all", "전체"], ["common", "일반"], ["rare", "희귀"], ["epic", "영웅"], ["start", "태초"], ["legacy", "유산"]];

function openMenuPanel(kind) {
    const titles = { info: "정보 목록", settings: "환경설정", transfer: "데이터 이관" };
    document.getElementById("menuPanelTitle").innerText = titles[kind];
    document.getElementById("menuPanel").dataset.kind = kind;
    document.getElementById("menuPanel").style.display = "flex";
    renderMenuPanel();
}
function closeMenuPanel() { document.getElementById("menuPanel").style.display = "none"; }

function renderMenuPanel() {
    const kind = document.getElementById("menuPanel").dataset.kind;
    const body = document.getElementById("menuPanelBody");
    body.innerHTML = "";
    if (kind === "info") renderInfo(body);
    else if (kind === "settings") renderSettings(body);
    else renderTransfer(body);
}

// ---------- 정보 목록 ----------
function renderInfo(body) {
    const tabs = document.createElement("div");
    tabs.className = "menuTabs";
    [["tutorial", "튜토리얼"], ["abilities", "능력"], ["bosses", "보스"]].forEach(([id, label]) => {
        const b = document.createElement("button");
        b.innerText = label;
        b.className = "menuTab" + (infoTab === id ? " on" : "");
        b.onclick = () => { infoTab = id; renderMenuPanel(); };
        tabs.appendChild(b);
    });
    body.appendChild(tabs);
    const box = document.createElement("div");
    box.className = "infoBox";
    if (infoTab === "abilities") {
        const f = document.createElement("div");
        f.className = "menuTabs filter";
        RARITY_FILTERS.forEach(([id, label]) => {
            const b = document.createElement("button");
            b.innerText = label;
            b.className = "menuTab" + (infoRarity === id ? " on" : "");
            b.onclick = () => { infoRarity = id; renderMenuPanel(); };
            f.appendChild(b);
        });
        body.appendChild(f);
    }
    if (infoTab === "tutorial") box.innerHTML = TUTORIAL.map(t => `<div class="infoItem"><h4>${t[0]}</h4><p>${t[1]}</p></div>`).join("");
    else if (infoTab === "abilities") box.innerHTML = abilityInfoHtml();
    else box.innerHTML = bossInfoHtml();
    body.appendChild(box);
}

function infoCard(seen, title, tag, desc) {
    return seen
        ? `<div class="infoItem"><h4>${title}${tag ? ` <small>${tag}</small>` : ""}</h4><p>${desc}</p></div>`
        : `<div class="infoItem locked"><h4>???</h4><p>아직 얻지 못했습니다.</p></div>`;
}

function abilityInfoHtml() {
    const S = saveData.seen;
    const all = abilities.concat(INFINITE_ABILITIES);
    const got = all.filter(a => S.a[a.id]).length + START_ABILITIES.filter(a => S.s[a.id]).length +
        Object.values(BOSS_REWARDS).reduce((n, l) => n + l.filter(r => S.p[r.id]).length, 0);
    const total = all.length + START_ABILITIES.length +
        Object.values(BOSS_REWARDS).reduce((n, l) => n + l.length, 0);
    let h = `<div class="infoSum">획득한 능력 ${got} / ${total}</div>`;
    const f = infoRarity;
    // 일반/희귀/영웅 능력 (등급 필터 적용)
    const shown = all.filter(a => f === "all" || f === a.rarity);
    if (shown.length > 0) {
        h += "<h3>능력</h3>";
        shown.forEach(a => { h += infoCard(S.a[a.id], a.name, RARITY_NAME[a.rarity] || "", a.describe(1)); });
    }
    if (f === "all" || f === "start") {
        h += "<h3>시작 능력 (태초)</h3>";
        START_ABILITIES.forEach(a => { h += infoCard(S.s[a.id], a.name, "태초", a.description); });
    }
    if (f === "all" || f === "legacy") {
        h += "<h3>보스 보상 (유산)</h3>";
        Object.keys(BOSS_REWARDS).forEach(boss => {
            BOSS_REWARDS[boss].forEach(r => { h += infoCard(S.p[r.id], r.name, boss, r.description); });
        });
    }
    return h;
}

function bossInfoHtml() {
    const S = saveData.seen.b;
    const names = Object.keys(BOSS_LINES);
    const met = names.filter(n => S[n]).length;
    let h = `<div class="infoSum">대면한 보스 ${met} / ${names.length}</div>`;
    names.forEach(n => {
        const rec = S[n], L = BOSS_LINES[n];
        if (!rec) { h += `<div class="infoItem locked"><h4>???</h4><p>아직 만나지 못했습니다.</p></div>`; return; }
        const quote = segs => segs.map(s => s[0]).join("");
        const rewards = (BOSS_REWARDS[n] || []).map(r => `<li><b>${r.name}</b> — ${r.description}</li>`).join("");
        h += `<div class="infoItem"><h4 style="color:${L.color}">${n}</h4>
            <p>만난 횟수 ${rec.faced} · 격파 횟수 ${rec.defeated}</p>
            <p class="quote" style="color:${L.color}">「 ${quote(L.intro)} 」</p>
            ${rec.defeated > 0 ? `<p class="quote" style="color:${L.color}">「 ${quote(L.win)} 」</p><ul>${rewards}</ul>` : ""}
            </div>`;
    });
    return h;
}

// ---------- 환경설정 ----------
const SETTING_ROWS = [
    { key: "shake", label: "화면 흔들림", type: "bool" },
    { key: "flash", label: "화면 번쩍임 (피해/회복)", type: "bool" },
    { key: "combo", label: "콤보 표시", type: "bool" },
    { key: "dialogSpeed", label: "보스 대사 속도", type: "choice",
      choices: [["slow", "느리게"], ["normal", "보통"], ["fast", "빠르게"], ["instant", "즉시"]] }
];

function applySettings() {
    const s = saveData.settings;
    document.body.classList.toggle("set-noshake", !s.shake);
    document.body.classList.toggle("set-noflash", !s.flash);
    document.body.classList.toggle("set-nocombo", !s.combo);
}

function renderSettings(body) {
    const s = saveData.settings;
    SETTING_ROWS.forEach(row => {
        const r = document.createElement("div");
        r.className = "setRow";
        r.innerHTML = `<span>${row.label}</span>`;
        const ctl = document.createElement("div");
        if (row.type === "bool") {
            const b = document.createElement("button");
            b.className = "menuTab" + (s[row.key] ? " on" : "");
            b.innerText = s[row.key] ? "켜짐" : "꺼짐";
            b.onclick = () => { s[row.key] = !s[row.key]; writeSave(); applySettings(); renderMenuPanel(); };
            ctl.appendChild(b);
        } else {
            row.choices.forEach(([v, label]) => {
                const b = document.createElement("button");
                b.className = "menuTab" + (s[row.key] === v ? " on" : "");
                b.innerText = label;
                b.onclick = () => { s[row.key] = v; writeSave(); renderMenuPanel(); };
                ctl.appendChild(b);
            });
        }
        r.appendChild(ctl);
        body.appendChild(r);
    });
    const reset = document.createElement("div");
    reset.className = "setRow";
    reset.innerHTML = "<span>저장 데이터 초기화<br><small>클리어 기록, 정보 목록, 설정이 모두 지워집니다</small></span>";
    const rb = document.createElement("button");
    rb.className = "menuTab danger";
    rb.innerText = "초기화";
    rb.onclick = () => {
        if (!confirm("저장된 모든 데이터를 지울까요? 되돌릴 수 없습니다.")) return;
        try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
        location.reload();
    };
    reset.appendChild(rb);
    body.appendChild(reset);
}

// ---------- 데이터 이관 ----------
function renderTransfer(body) {
    body.innerHTML = `
        <p class="note">진행 데이터는 이 브라우저에만 저장됩니다. 다른 기기나 브라우저에서 이어하려면 아래에서 옮기세요.<br>옮기는 정보: 해금한 승천, 정보 목록(획득 능력·만난 보스), 클리어 기록, 최고 점수</p>
        <div class="infoItem"><h4>데이터 추출하기</h4>
            <textarea id="exportText" readonly rows="4"></textarea>
            <div class="btnRow"><button class="menuTab" id="exportCopy">텍스트 복사</button><button class="menuTab" id="exportFile">파일로 저장</button></div></div>
        <div class="infoItem"><h4>데이터 불러오기</h4>
            <textarea id="importText" rows="4" placeholder="추출한 텍스트를 여기에 붙여넣으세요"></textarea>
            <div class="btnRow"><button class="menuTab" id="importGo">불러오기</button><label class="menuTab fileBtn">파일 선택<input type="file" id="importFile" accept=".txt,text/plain" hidden></label></div>
            <div id="importMsg"></div></div>`;
    const ex = document.getElementById("exportText");
    ex.value = exportSaveText();
    const msg = document.getElementById("importMsg");
    document.getElementById("exportCopy").onclick = () => {
        ex.select();
        let ok = false;
        try { ok = document.execCommand("copy"); } catch (e) {}
        if (!ok && navigator.clipboard) navigator.clipboard.writeText(ex.value);
        msg.className = "ok"; msg.innerText = "복사했습니다.";
    };
    document.getElementById("exportFile").onclick = () => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([ex.value], { type: "text/plain" }));
        a.download = "typing-survivor-save.txt";
        document.body.appendChild(a); a.click(); a.remove();
    };
    const doImport = text => {
        const r = importSaveText(text);
        msg.className = r.ok ? "ok" : "err";
        msg.innerText = r.ok ? "불러왔습니다! 정보가 최신화되었습니다." : r.error;
        if (r.ok) ex.value = exportSaveText();
    };
    document.getElementById("importGo").onclick = () => doImport(document.getElementById("importText").value);
    document.getElementById("importFile").onchange = e => {
        const f = e.target.files[0];
        if (!f) return;
        const rd = new FileReader();
        rd.onload = () => { document.getElementById("importText").value = rd.result; doImport(rd.result); };
        rd.readAsText(f);
    };
}

applySettings();
