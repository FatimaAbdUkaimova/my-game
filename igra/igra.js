const SUITS = ["♠", "♥", "♦", "♣"],
  RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"],
  RED = ["♥", "♦"];
let deck = [],
  playerHand = [],
  aiHand = [],
  discardPile = [],
  selected = null,
  phase = "idle",
  playerScore = 0,
  aiScore = 0,
  round = 1;

function cv(r) {
  return ["J", "Q", "K"].includes(r) ? 10 : r === "A" ? 1 : +r;
}
function mc(r, s) {
  return { r, s, v: cv(r), id: r + s };
}
function makeDeck() {
  let d = [];
  for (let s of SUITS) for (let r of RANKS) d.push(mc(r, s));
  return d;
}
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    let j = 0 | (Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function isMeld(cards) {
  if (cards.length < 3) return false;
  let ranks = cards.map((c) => c.r),
    suits = cards.map((c) => c.s);
  if (suits.every((s) => s === suits[0])) {
    let idx = cards.map((c) => RANKS.indexOf(c.r)).sort((a, b) => a - b);
    let ok = true;
    for (let i = 1; i < idx.length; i++)
      if (idx[i] !== idx[i - 1] + 1) {
        ok = false;
        break;
      }
    if (ok) return true;
  }
  if (ranks.every((r) => r === ranks[0])) return true;
  return false;
}

function deadwood(hand) {
  let n = hand.length,
    best = hand.reduce((s, c) => s + c.v, 0);
  function trySubsets(start, meldCards, freeCards) {
    let dw = freeCards.reduce((s, c) => s + c.v, 0);
    if (dw < best) best = dw;
    for (let i = start; i < hand.length; i++) {
      for (let j = i + 1; j < hand.length; j++) {
        for (let k = j + 1; k < hand.length; k++) {
          let g = [hand[i], hand[j], hand[k]];
          if (
            !freeCards.includes(hand[i]) ||
            !freeCards.includes(hand[j]) ||
            !freeCards.includes(hand[k])
          )
            continue;
          if (isMeld(g)) {
            let newFree = freeCards.filter(
              (c) => c !== hand[i] && c !== hand[j] && c !== hand[k],
            );
            let dw2 = newFree.reduce((s, c) => s + c.v, 0);
            if (dw2 < best) best = dw2;
            for (let l = k + 1; l < hand.length; l++)
              for (let m = l + 1; m < hand.length; m++)
                for (let p = m + 1; p < hand.length; p++) {
                  let g2 = [hand[l], hand[m], hand[p]];
                  if (
                    !newFree.includes(hand[l]) ||
                    !newFree.includes(hand[m]) ||
                    !newFree.includes(hand[p])
                  )
                    continue;
                  if (isMeld(g2)) {
                    let f2 = newFree.filter(
                      (c) => c !== hand[l] && c !== hand[m] && c !== hand[p],
                    );
                    let d3 = f2.reduce((s, c) => s + c.v, 0);
                    if (d3 < best) best = d3;
                  }
                }
          }
        }
      }
    }
  }
  trySubsets(0, [], [...hand]);
  return best;
}

function cardEl(c, clickable = true) {
  let isRed = RED.includes(c.s);
  let sel = selected === c.id ? " selected" : "";
  let click = clickable ? `onclick="selectCard('${c.id}')"` : "";
  return `<div class="card ${isRed ? "red" : "black"}${sel}" data-id="${c.id}" ${click}>
    <div class="corner tl"><div>${c.r}</div><div>${c.s}</div></div>
    <div class="crank">${c.r}</div><div class="csuit">${c.s}</div>
    <div class="corner br"><div>${c.r}</div><div>${c.s}</div></div>
  </div>`;
}

function discardCardEl(c) {
  let isRed = RED.includes(c.s);
  return `<div class="card ${isRed ? "red" : "black"}" style="cursor:pointer;" onclick="drawFromDiscard()">
    <div class="corner tl"><div>${c.r}</div><div>${c.s}</div></div>
    <div class="crank">${c.r}</div><div class="csuit">${c.s}</div>
    <div class="corner br"><div>${c.r}</div><div>${c.s}</div></div>
  </div>`;
}

function render() {
  document.getElementById("ai-hand").innerHTML = aiHand
    .map(() => '<div class="card-back"></div>')
    .join("");
  document.getElementById("ai-count").textContent = aiHand.length;
  document.getElementById("player-hand").innerHTML = playerHand
    .map((c) => cardEl(c))
    .join("");
  let top = discardPile.length ? discardPile[discardPile.length - 1] : null;
  document.getElementById("discard-slot").innerHTML = top
    ? discardCardEl(top)
    : '<span style="color:rgba(255,255,255,0.18);font-size:0.65rem;">пусто</span>';
  document.getElementById("deck-count").textContent = deck.length;
  let dw = deadwood(playerHand);
  document.getElementById("dw-val").textContent = dw;
  document.getElementById("dw-badge").className =
    "dw-badge" + (dw <= 10 ? " low" : "");
  document.getElementById("p-score").textContent = playerScore;
  document.getElementById("ai-score").textContent = aiScore;
  document.getElementById("round-badge").firstChild.textContent =
    "Раунд " + round;
  document.getElementById("btn-knock").disabled = !(
    phase === "discard" && dw <= 10
  );
  document.getElementById("btn-gin").disabled = !(
    phase === "discard" && dw === 0
  );
}

function setMsg(t) {
  document.getElementById("msg").textContent = t;
}
function setPhase(t) {
  document.getElementById("phase-text").textContent = t;
}
function showAI(on) {
  document.getElementById("ai-thinking").classList.toggle("show", on);
  document.getElementById("turn-ind").style.display = on ? "none" : "flex";
  setPhase(on ? "Ход ИИ" : "Ваш ход");
}

function startGame() {
  hideOverlay();
  deck = shuffle(makeDeck());
  playerHand = [];
  aiHand = [];
  discardPile = [];
  for (let i = 0; i < 10; i++) {
    playerHand.push(deck.pop());
    aiHand.push(deck.pop());
  }
  discardPile.push(deck.pop());
  selected = null;
  phase = "draw";
  showAI(false);
  setMsg("Возьмите карту из колоды или сброса");
  render();
}

function selectCard(id) {
  if (phase !== "discard") {
    setMsg("Сначала возьмите карту из колоды или сброса!");
    return;
  }
  if (selected === id) {
    doDiscard(id);
    return;
  }
  selected = id;
  render();
  setMsg("Карта выбрана — нажмите её снова чтобы выбросить");
}

function doDiscard(id) {
  let idx = playerHand.findIndex((c) => c.id === id);
  if (idx < 0) return;
  discardPile.push(playerHand.splice(idx, 1)[0]);
  selected = null;
  phase = "ai";
  showAI(true);
  setMsg("Ход ИИ...");
  render();
  setTimeout(aiTurn, 800 + Math.random() * 700);
}

function drawFromDeck() {
  if (phase !== "draw") {
    setMsg(
      phase === "discard" ? "Выбросьте карту сначала" : "Ждите своего хода",
    );
    return;
  }
  if (!deck.length) {
    endRound("empty");
    return;
  }
  let c = deck.pop();
  playerHand.push(c);
  phase = "discard";
  setMsg(`Взяли ${c.r}${c.s} — выбросьте ненужную карту`);
  render();
}

function drawFromDiscard() {
  if (phase === "discard") {
    if (selected) {
      doDiscard(selected);
      return;
    }
    setMsg("Выберите карту из руки для сброса");
    return;
  }
  if (phase !== "draw") {
    setMsg("Ждите своего хода");
    return;
  }
  if (!discardPile.length) {
    setMsg("Куча сброса пуста");
    return;
  }
  let c = discardPile.pop();
  playerHand.push(c);
  phase = "discard";
  setMsg(`Взяли ${c.r}${c.s} из сброса — выбросьте карту`);
  render();
}

function doKnock() {
  if (phase !== "discard") return;
  if (!selected) {
    setMsg("Выберите карту для сброса перед нокаутом");
    return;
  }
  let idx = playerHand.findIndex((c) => c.id === selected);
  if (idx < 0) return;
  discardPile.push(playerHand.splice(idx, 1)[0]);
  selected = null;
  render();
  endRound("player-knock");
}

function doGin() {
  if (phase !== "discard") return;
  if (!selected) {
    setMsg("Выберите карту для сброса");
    return;
  }
  let idx = playerHand.findIndex((c) => c.id === selected);
  if (idx < 0) return;
  discardPile.push(playerHand.splice(idx, 1)[0]);
  selected = null;
  render();
  endRound("player-gin");
}

function aiTurn() {
  let top = discardPile.length ? discardPile[discardPile.length - 1] : null,
    drew = false;
  if (top) {
    let worst = aiHand.reduce((w, c) => (c.v > w.v ? c : w), aiHand[0]);
    let testHand = [...aiHand.filter((c) => c !== worst), top];
    if (deadwood(testHand) < deadwood(aiHand)) {
      aiHand.push(discardPile.pop());
      drew = true;
    }
  }
  if (!drew) {
    if (!deck.length) {
      endRound("empty");
      return;
    }
    aiHand.push(deck.pop());
  }
  let worst = aiHand.reduce((w, c) => (c.v > w.v ? c : w), aiHand[0]);
  aiHand = aiHand.filter((c) => c !== worst);
  discardPile.push(worst);
  let dw = deadwood(aiHand);
  if (dw === 0) {
    endRound("ai-gin");
    return;
  }
  if (dw <= 8 && Math.random() < 0.45) {
    endRound("ai-knock");
    return;
  }
  phase = "draw";
  showAI(false);
  setMsg("Ваш ход — возьмите карту");
  render();
}

function endRound(reason) {
  let pdw = deadwood(playerHand),
    adw = deadwood(aiHand),
    title = "",
    sub = "",
    pts = 0;
  if (reason === "player-gin") {
    pts = 20 + adw;
    playerScore += pts;
    title = "Джин! 🃏";
    sub = `+${pts} очков вам`;
  } else if (reason === "player-knock") {
    if (pdw < adw) {
      pts = adw - pdw;
      playerScore += pts;
      title = "Нокаут! ✊";
      sub = `Вы выиграли раунд (+${pts})`;
    } else {
      pts = pdw - adw + 10;
      aiScore += pts;
      title = "ИИ отбился 😤";
      sub = `ИИ получает +${pts}`;
    }
  } else if (reason === "ai-gin") {
    pts = 20 + pdw;
    aiScore += pts;
    title = "ИИ — Джин! 🤖";
    sub = `ИИ получает +${pts}`;
  } else if (reason === "ai-knock") {
    if (adw < pdw) {
      pts = pdw - adw;
      aiScore += pts;
      title = "ИИ нокаутировал 😤";
      sub = `ИИ получает +${pts}`;
    } else {
      pts = adw - pdw + 10;
      playerScore += pts;
      title = "Вы отбились! 🎉";
      sub = `Вы получаете +${pts}`;
    }
  } else {
    title = "Ничья";
    sub = "Колода закончилась";
  }
  phase = "idle";
  if (playerScore >= 100) {
    showOverlay("Победа! 🏆", "Вы набрали 100+ очков", true);
    playerScore = 0;
    aiScore = 0;
    round = 1;
  } else if (aiScore >= 100) {
    showOverlay("ИИ победил 🤖", "ИИ набрал 100+ очков", true);
    playerScore = 0;
    aiScore = 0;
    round = 1;
  } else {
    round++;
    showOverlay(title, sub, false);
  }
}

function showOverlay(title, sub, isEnd) {
  document.getElementById("ov-title").textContent = title;
  document.getElementById("ov-sub").textContent = sub;
  document.getElementById("ov-score").innerHTML =
    `<span>${playerScore}</span> : <span>${aiScore}</span>`;
  document.getElementById("ov-btn").textContent = isEnd
    ? "Новая игра"
    : "Следующий раунд";
  document.getElementById("overlay").classList.add("show");
}
function hideOverlay() {
  document.getElementById("overlay").classList.remove("show");
}
function toggleRules() {
  document.getElementById("rules-panel").classList.toggle("open");
}

document.getElementById("overlay").classList.add("show");
