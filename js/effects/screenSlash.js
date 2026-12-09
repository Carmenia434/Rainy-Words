// ====================================
// js/effects/screenSlash.js — 화면 사선 절단 연출 (전뇌적 유희의 사역 2페이즈 등장 / 카운터)
// ====================================

// target 요소를 사선으로 가른 뒤 조각내어 떨어뜨리고, 끝나면 done()을 호출한다.
// 원본은 연출 동안 숨겨지고, 연출이 끝나면 visibility만 되돌린다 (표시 여부는 done에서 결정).
function screenSlash(target, done, opts = {}) {
    const r = target.getBoundingClientRect();
    const W = r.width, H = r.height;
    const prevVis = target.style.visibility;
    const wrap = document.createElement("div");
    wrap.className = "slashWrap";
    wrap.style.cssText = "position:fixed;left:" + r.left + "px;top:" + r.top + "px;width:" + W +
        "px;height:" + H + "px;z-index:9999;pointer-events:none;";

    // 절단선: 우상단(80%,0) → 좌하단(20%,100%). 조각은 절단선 양쪽을 다시 3개씩 나눈다.
    const SHARDS = [
        [[0, 0], [80, 0], [50, 50]], [[0, 0], [50, 50], [0, 100]], [[0, 100], [50, 50], [20, 100]],
        [[80, 0], [100, 0], [50, 50]], [[100, 0], [100, 100], [50, 50]], [[100, 100], [20, 100], [50, 50]]
    ];
    const shardEls = SHARDS.map(pts => {
        const s = document.createElement("div");
        s.style.cssText = "position:absolute;inset:0;transform:translate(0,0);will-change:transform,opacity;";
        s.style.clipPath = "polygon(" + pts.map(p => p[0] + "% " + p[1] + "%").join(",") + ")";
        const c = target.cloneNode(true);
        c.style.cssText += ";position:absolute;inset:auto;left:0;top:0;margin:0;width:" + W + "px;height:" +
            H + "px;visibility:visible;pointer-events:none;";
        s.appendChild(c);
        wrap.appendChild(s);
        return s;
    });

    // 절단선 (빛)
    const x1 = W * 0.8, y1 = 0, x2 = W * 0.2, y2 = H;
    const len = Math.hypot(x2 - x1, y2 - y1) * 1.15;
    const ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
    const line = document.createElement("div");
    line.style.cssText = "position:absolute;left:" + (W / 2) + "px;top:" + (H / 2) + "px;width:" + len +
        "px;height:5px;margin:-2px 0 0 " + (-len / 2) + "px;background:#fff;border-radius:3px;" +
        "box-shadow:0 0 14px 4px " + (opts.red ? "#ff3b3b" : "#fff") + ",0 0 40px 10px " +
        (opts.red ? "#ff0000" : "#9fe8ff") + ";transform:rotate(" + ang + "deg) scaleX(0);z-index:2;";
    wrap.appendChild(line);

    target.style.visibility = "hidden";
    document.body.appendChild(wrap);

    // 1) 선이 그어진다
    line.animate([{ transform: "rotate(" + ang + "deg) scaleX(0)" },
                  { transform: "rotate(" + ang + "deg) scaleX(1)" }],
                 { duration: 170, easing: "ease-out", fill: "forwards" });
    // 2) 두 쪽으로 어긋난다
    setTimeout(() => {
        const left = [0, 1, 2], right = [3, 4, 5];
        left.forEach(i => shardEls[i].animate([{ transform: "translate(0,0)" },
            { transform: "translate(-12px,10px) rotate(-1.2deg)" }], { duration: 260, easing: "ease-out", fill: "forwards" }));
        right.forEach(i => shardEls[i].animate([{ transform: "translate(0,0)" },
            { transform: "translate(12px,-10px) rotate(1.2deg)" }], { duration: 260, easing: "ease-out", fill: "forwards" }));
        line.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: "forwards" });
        if (opts.red) {
            const fl = document.getElementById("damageFlash");
            fl.classList.remove("active"); void fl.offsetWidth; fl.classList.add("active");
        }
    }, 260);
    // 3) 깨져서 떨어진다
    setTimeout(() => {
        shardEls.forEach((s, i) => {
            const dx = (i < 3 ? -1 : 1) * (40 + Math.random() * 160);
            const dy = 260 + Math.random() * 380;
            const rot = (Math.random() - 0.5) * 70;
            const base = i < 3 ? "translate(-12px,10px) rotate(-1.2deg)" : "translate(12px,-10px) rotate(1.2deg)";
            s.animate([{ transform: base, opacity: 1 },
                       { transform: "translate(" + dx + "px," + dy + "px) rotate(" + rot + "deg)", opacity: 0 }],
                      { duration: 850, delay: Math.random() * 140, easing: "cubic-bezier(.5,0,1,.6)", fill: "forwards" });
        });
    }, 720);
    // 4) 정리
    setTimeout(() => {
        wrap.remove();
        target.style.visibility = prevVis;
        if (done) done();
    }, 720 + 850 + 160);
}
