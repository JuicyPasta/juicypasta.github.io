// The landing page's few moving parts: the question in the hero and the habit under it, the red star, the tabs. Without
// it the page still reads: the question stands unanswered and the four tabs are four sections.
(() => {
  const $ = (id) => document.getElementById(id);
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  // --- the question ---------------------------------------------------------------------------
  // It is one of the app's habits, "Where was their jungler?" (recall_jungler), asked and scored by its rules: three
  // random minutes, right within 1,500 units, close (half) within 3,000 or in the right area, and the share of the
  // points is the score (packages/core: types/quiz.ts, scoreFromPct). Map units are the game's own.
  const SIZE = 14870, RIGHT = 1500, CLOSE = 3000, SIGHT = 1350;
  // `path` is her last camps in order: what the stars on the map join up once you've answered.
  const KRUGS = [6317, 12146], RED = [7101, 10900], RAPTORS = [7987, 9471], WOLVES = [11008, 8387], BLUE = [11032, 7002], GROMP = [12702, 6443];
  const ROUNDS = [
    { time: "4:00", me: [7765, 4020], at: [8900, 3009], where: "your botside jungle", kills: "0 to 1", path: [KRUGS, RED, RAPTORS, WOLVES, BLUE, GROMP], dry: "Krugs, red, raptors, wolves, blue, gromp, you. That's 1,520 units away. You can see 1,350." },
    { time: "6:00", me: [3821, 7901], at: [10500, 5100], where: "your topside jungle", kills: "1 to 3", path: [RAPTORS, WOLVES, BLUE], dry: "Raptors, wolves, blue, your bot lane. They found out first." },
    { time: "8:00", me: [9866, 4414], at: [1450, 11900], where: "bot river", kills: "2 to 5", path: [BLUE, WOLVES, RAPTORS, RED, KRUGS], dry: "Blue, wolves, raptors, red, krugs, your top laner. Good news for once: the dragon was free." },
  ];
  const END = ["You should be more paranoid.", "You could be more paranoid.", "Nearly paranoid enough.", "Paranoid enough. Go play."];
  const WORDS = { top_lane: "top lane", mid_lane: "mid lane", bot_lane: "bot lane", river_top: "top river", river_bot: "bot river", blue_base: "your base", red_base: "the enemy base", blue_jungle_top: "your topside jungle", blue_jungle_bot: "your botside jungle", red_jungle_top: "the enemy topside jungle", red_jungle_bot: "the enemy botside jungle" };

  function zone(x, y) {
    const base = (a, b) => a < 4800 && b < 4800 && Math.hypot(a, b) < 5600;
    if (base(x, y)) return "blue_base";
    if (base(14820 - x, 14880 - y)) return "red_base";
    if (x < 1800 || y > 13000) return "top_lane";
    if (y < 1880 || x > 13020) return "bot_lane";
    if (Math.abs(x - y) < 1000) return "mid_lane";
    const side = y > x ? "top" : "bot";
    if (Math.abs(x + y - 14900) < 1600) return `river_${side}`;
    return `${x + y < 14900 ? "blue" : "red"}_jungle_${side}`;
  }

  const map = $("map"), marks = $("marks"), answer = $("answer"), go = $("go"), good = $("good"), said = $("said"), fourth = $("fourth");
  const GOOD = good.textContent, SAID = said.textContent;
  let round = 0, right = 0, points = 0, done = false, aim = null;
  const X = (x) => x / 10, Y = (y) => (SIZE - y) / 10;
  const at = ([x, y]) => `cx="${X(x)}" cy="${Y(y)}"`;

  const star = (x, y, r, w) => { const a = r * w; return `M${x} ${y - r}Q${x + a} ${y - a} ${x + r} ${y}Q${x + a} ${y + a} ${x} ${y + r}Q${x - a} ${y + a} ${x - r} ${y}Q${x - a} ${y - a} ${x} ${y - r}Z`; };
  /** The way she came: her last camps joined up, and the red star where she is now. */
  function trail(r) {
    const pts = [...r.path, r.at].map(([x, y]) => [X(x), Y(y)]), upto = [0];
    for (let i = 1; i < pts.length; i++) upto.push(upto[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const len = Math.ceil(upto.at(-1)), [x, y] = pts.at(-1);
    return `<path class="path" style="--len:${len}" d="M${pts.map((p) => p.join(" ")).join("L")}"/>`
      + pts.slice(0, -1).map((p, i) => `<path class="camp" style="--at:${(upto[i] / len).toFixed(2)}" d="${star(...p, 46, 0.24)}"/>`).join("")
      + `<circle class="glow" cx="${x}" cy="${y}" r="170"/><path class="her" d="${star(x, y, 84, 0.2)}"/>`;
  }
  const you = (r) => `<circle class="sight" ${at(r.me)} r="${SIGHT / 10}"/><circle class="me" ${at(r.me)} r="30"/>`;

  function show() {
    const r = ROUNDS[round];
    done = false; aim = null;
    map.classList.remove("done");
    marks.innerHTML = you(r);
    $("count").textContent = `${round + 1} of ${ROUNDS.length}`;
    $("title").textContent = `Briar at ${r.time}`;
    $("context").innerHTML = `You were in <b>${r.where}</b>. Kills <b>${r.kills.replaceAll(" ", "\u00a0")}</b>.`;
    answer.innerHTML = `<p class="todo">${round ? "Where was Briar this time?" : "You're the blue dot. Where was Briar?"}</p>`;
    go.textContent = "Don't know"; go.classList.remove("on");
  }

  function reveal(guess) {
    const r = ROUNDS[round], truth = zone(...r.at);
    let grade = "wrong", word = "Skipped", line = `Briar was in ${WORDS[truth]}.`;
    if (guess) {
      const off = Math.round(Math.hypot(guess[0] - r.at[0], guess[1] - r.at[1])), mine = zone(...guess);
      grade = off <= RIGHT ? "right" : off <= CLOSE || mine === truth ? "close" : "wrong";
      word = { right: "Right", close: "Close", wrong: "Off" }[grade];
      const units = `${off.toLocaleString("en-US")} units off`;
      line = grade === "right" ? `${units}: Briar was in ${WORDS[truth]}.` : mine === truth ? `${units}, but in the right area.` : `${units}: Briar was in ${WORDS[truth]}, not in ${WORDS[mine]}.`;
      if (grade === "right") right++;
      points += { right: 1, close: 0.5, wrong: 0 }[grade];
    }
    done = true;
    map.classList.add("done");
    const colour = { right: "--you", close: "--ask", wrong: "--them" }[grade];
    marks.innerHTML = you(r)
      + (guess ? `<line class="link" style="--lc:var(${colour})" x1="${X(guess[0])}" y1="${Y(guess[1])}" x2="${X(r.at[0])}" y2="${Y(r.at[1])}"/><circle class="guess" ${at(guess)} r="36"/><text class="guess-q" x="${X(guess[0])}" y="${Y(guess[1]) + 16}">?</text>` : "")
      + trail(r);
    answer.innerHTML = `<p class="grade ${grade}">${word}</p><p>${line}</p><p class="dry">${r.dry}</p>`;
    go.textContent = round < ROUNDS.length - 1 ? "Next" : "How did I do?";
    go.classList.add("on");
  }

  function finish() {
    round = ROUNDS.length;
    $("count").textContent = "Done";
    $("title").textContent = `${right} of ${ROUNDS.length}`;
    $("context").innerHTML = `You knew where Briar was <b>${right === 1 ? "once" : right === 2 ? "twice" : right ? "every time" : "never"}</b>.`;
    answer.innerHTML = `<p class="dry">${END[right]}</p>`;
    go.textContent = "Again"; go.classList.remove("on");
    const share = points / ROUNDS.length, score = share >= 0.9 ? 5 : share >= 0.7 ? 4 : share >= 0.5 ? 3 : share > 0 ? 2 : 1, star = score >= 4;
    fourth.classList.toggle("out", star);
    good.textContent = star ? "4 of 5 good games" : GOOD;
    said.textContent = star ? `That's a ${score} out of 5. One more good one and this habit is yours.` : `That's a ${score} out of 5, so no star. It takes a 4. There's always the next game.`;
  }

  go.addEventListener("click", () => {
    if (round >= ROUNDS.length) { round = right = points = 0; fourth.classList.remove("out"); good.textContent = GOOD; said.textContent = SAID; show(); }
    else if (!done) reveal(null);
    else if (round < ROUNDS.length - 1) { round++; show(); }
    else finish();
  });
  map.addEventListener("click", (e) => {
    if (done || round >= ROUNDS.length) return;
    const b = map.getBoundingClientRect();
    reveal([((e.clientX - b.left) / b.width) * SIZE, (1 - (e.clientY - b.top) / b.height) * SIZE]);
  });
  map.addEventListener("keydown", (e) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (done || round >= ROUNDS.length || (!d && e.key !== "Enter")) return;
    e.preventDefault();
    if (!d) { if (aim) reveal(aim); return; }
    aim ??= [SIZE / 2, SIZE / 2];
    const step = e.shiftKey ? 1500 : 500;
    aim = aim.map((v, i) => Math.min(SIZE - 200, Math.max(200, v + d[i] * step)));
    marks.innerHTML = you(ROUNDS[round]) + `<circle class="aim" ${at(aim)} r="44"/>`;
  });
  if (matchMedia("(pointer: coarse)").matches) $("hint").textContent = "Tap the map";
  show();

  // --- the red star -------------------------------------------------------------------------------
  // It goes from star to star across the sky, toward you, and leaves the line behind it. Never while the pointer is
  // moving: you look away, and it's closer. With reduced motion it stays where it is, halfway.
  const stops = [...document.querySelectorAll(".stop")], hunter = $("hunter"), line = $("trail");
  const spot = (el) => [el.offsetLeft + el.offsetWidth / 2, el.offsetTop + el.offsetHeight / 2];
  let stop = calm.matches ? 4 : 1, touched = 0;
  function sky() {
    hunter.className = `hunter at${stop}`;
    line.innerHTML = stops.slice(1, stop).map((el, i) => {
      const [x1, y1] = spot(stops[i]), [x2, y2] = spot(el), len = Math.hypot(x2 - x1, y2 - y1), gx = (x2 - x1) / len * 15, gy = (y2 - y1) / len * 15;
      return `<line style="--len:${Math.ceil(len)}" x1="${x1 + gx}" y1="${y1 + gy}" x2="${x2 - gx}" y2="${y2 - gy}"/>`;
    }).join("");
  }
  sky();
  addEventListener("resize", sky);
  addEventListener("pointermove", () => { touched = Date.now(); }, { passive: true });
  if (!calm.matches) setInterval(() => {
    if (document.hidden || scrollY > innerHeight || Date.now() - touched < 1200) return;
    if (stop < stops.length) { stop++; sky(); return; }
    // caught up with you: gone, and back where it started
    hunter.style.opacity = line.style.opacity = "0";
    setTimeout(() => { hunter.style.transition = "none"; stop = 1; sky(); void hunter.offsetWidth; hunter.style.transition = ""; hunter.style.opacity = line.style.opacity = ""; }, 600);
  }, 3600);

  // --- the tabs -----------------------------------------------------------------------------------
  const list = document.querySelector('[role="tablist"]'), tabs = [...list.children];
  const pick = (t, focus) => {
    for (const x of tabs) {
      const on = x === t;
      x.setAttribute("aria-selected", String(on)); x.tabIndex = on ? 0 : -1;
      $(x.getAttribute("aria-controls")).hidden = !on;
    }
    if (focus) t.focus();
  };
  list.hidden = false;
  list.addEventListener("click", (e) => { const t = e.target.closest('[role="tab"]'); if (t) pick(t); });
  list.addEventListener("keydown", (e) => {
    const i = tabs.indexOf(document.activeElement), n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (i < 0 || n === undefined) return;
    e.preventDefault(); pick(tabs[(n + tabs.length) % tabs.length], true);
  });
  pick(tabs[0]);

  // --- the download ---------------------------------------------------------------------------
  const note = document.querySelector("[data-get]");
  const windows = /Windows/.test(navigator.userAgent);
  if (!windows) note.textContent = "It runs on Windows 10 and 11, so open this page on that computer. No Mac download yet.";
  else for (const a of document.querySelectorAll("a.btn")) a.addEventListener("click", () => {
    note.setAttribute("role", "status");
    note.innerHTML = "Windows will say it doesn't know this app. Click <b>More info</b>, then <b>Run anyway</b>.";
  });
})();
