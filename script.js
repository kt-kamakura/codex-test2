const BOARD_SIZE = 9;
const HUMAN = 1;
const AI = -1;

const PIECE_LABEL = {
  K: "王",
  R: "飛",
  B: "角",
  G: "金",
  S: "銀",
  N: "桂",
  L: "香",
  P: "歩"
};

const VALUES = { K: 10000, R: 900, B: 800, G: 600, S: 500, N: 350, L: 300, P: 100 };

const boardEl = document.getElementById("board");
const difficultyEl = document.getElementById("difficulty");
const restartEl = document.getElementById("restart");
const turnLabelEl = document.getElementById("turnLabel");
const messageEl = document.getElementById("message");
const aiHandEl = document.getElementById("aiHand");
const playerHandEl = document.getElementById("playerHand");

let state;
let selected = null;
let possibleMoves = [];

function setupBoard() {
  const empty = Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(null));
  const place = (r, c, side, type) => {
    empty[r][c] = { side, type, promoted: false };
  };

  ["L", "N", "S", "G", "K", "G", "S", "N", "L"].forEach((t, c) => {
    place(0, c, AI, t);
    place(8, 8 - c, HUMAN, t);
  });
  place(1, 1, AI, "B");
  place(1, 7, AI, "R");
  place(7, 1, HUMAN, "R");
  place(7, 7, HUMAN, "B");
  for (let c = 0; c < BOARD_SIZE; c += 1) {
    place(2, c, AI, "P");
    place(6, c, HUMAN, "P");
  }

  return empty;
}

function initGame() {
  state = {
    board: setupBoard(),
    hands: {
      [HUMAN]: { R: 0, B: 0, G: 0, S: 0, N: 0, L: 0, P: 0 },
      [AI]: { R: 0, B: 0, G: 0, S: 0, N: 0, L: 0, P: 0 }
    },
    turn: HUMAN,
    winner: null
  };
  selected = null;
  possibleMoves = [];
  setMessage("");
  render();
}

function inBoard(r, c) {
  return r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE;
}

function cloneState(src) {
  return {
    board: src.board.map((row) => row.map((p) => (p ? { ...p } : null))),
    hands: {
      [HUMAN]: { ...src.hands[HUMAN] },
      [AI]: { ...src.hands[AI] }
    },
    turn: src.turn,
    winner: src.winner
  };
}

function forward(side) {
  return side === HUMAN ? -1 : 1;
}

function promotionZone(side, row) {
  return side === HUMAN ? row <= 2 : row >= 6;
}

function canPromote(piece) {
  return ["P", "L", "N", "S", "B", "R"].includes(piece.type) && !piece.promoted;
}

function mustPromote(piece, toRow) {
  if (piece.promoted) return false;
  if (piece.type === "P" || piece.type === "L") {
    return toRow === (piece.side === HUMAN ? 0 : 8);
  }
  if (piece.type === "N") {
    return piece.side === HUMAN ? toRow <= 1 : toRow >= 7;
  }
  return false;
}

function goldSteps(side) {
  const f = forward(side);
  return [
    [f, 0],
    [f, -1],
    [f, 1],
    [0, -1],
    [0, 1],
    [-f, 0]
  ];
}

function kingSteps() {
  return [
    [-1, -1],
    [-1, 0],
    [-1, 1],
    [0, -1],
    [0, 1],
    [1, -1],
    [1, 0],
    [1, 1]
  ];
}

function slideMoves(board, r, c, side, dirs, out) {
  dirs.forEach(([dr, dc]) => {
    let nr = r + dr;
    let nc = c + dc;
    while (inBoard(nr, nc)) {
      const target = board[nr][nc];
      if (!target) {
        out.push({ from: [r, c], to: [nr, nc] });
      } else {
        if (target.side !== side) out.push({ from: [r, c], to: [nr, nc] });
        break;
      }
      nr += dr;
      nc += dc;
    }
  });
}

function pieceMoves(board, r, c) {
  const piece = board[r][c];
  if (!piece) return [];
  const out = [];
  const side = piece.side;
  const f = forward(side);
  const push = (dr, dc) => {
    const nr = r + dr;
    const nc = c + dc;
    if (!inBoard(nr, nc)) return;
    const t = board[nr][nc];
    if (!t || t.side !== side) out.push({ from: [r, c], to: [nr, nc] });
  };

  switch (piece.type) {
    case "K":
      kingSteps().forEach(([dr, dc]) => push(dr, dc));
      break;
    case "G":
      goldSteps(side).forEach(([dr, dc]) => push(dr, dc));
      break;
    case "S":
      if (piece.promoted) {
        goldSteps(side).forEach(([dr, dc]) => push(dr, dc));
      } else {
        [[f, -1], [f, 0], [f, 1], [-f, -1], [-f, 1]].forEach(([dr, dc]) => push(dr, dc));
      }
      break;
    case "N":
      if (piece.promoted) {
        goldSteps(side).forEach(([dr, dc]) => push(dr, dc));
      } else {
        [[2 * f, -1], [2 * f, 1]].forEach(([dr, dc]) => push(dr, dc));
      }
      break;
    case "L":
      if (piece.promoted) {
        goldSteps(side).forEach(([dr, dc]) => push(dr, dc));
      } else {
        slideMoves(board, r, c, side, [[f, 0]], out);
      }
      break;
    case "P":
      if (piece.promoted) {
        goldSteps(side).forEach(([dr, dc]) => push(dr, dc));
      } else {
        push(f, 0);
      }
      break;
    case "B":
      slideMoves(board, r, c, side, [[1, 1], [1, -1], [-1, 1], [-1, -1]], out);
      if (piece.promoted) {
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dr, dc]) => push(dr, dc));
      }
      break;
    case "R":
      slideMoves(board, r, c, side, [[1, 0], [-1, 0], [0, 1], [0, -1]], out);
      if (piece.promoted) {
        [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dr, dc]) => push(dr, dc));
      }
      break;
    default:
      break;
  }
  return out;
}

function kingPos(board, side) {
  for (let r = 0; r < BOARD_SIZE; r += 1) {
    for (let c = 0; c < BOARD_SIZE; c += 1) {
      const p = board[r][c];
      if (p && p.side === side && p.type === "K") return [r, c];
    }
  }
  return null;
}

function inCheck(position, side) {
  const k = kingPos(position.board, side);
  if (!k) return true;
  for (let r = 0; r < BOARD_SIZE; r += 1) {
    for (let c = 0; c < BOARD_SIZE; c += 1) {
      const p = position.board[r][c];
      if (!p || p.side === side) continue;
      const moves = pieceMoves(position.board, r, c);
      if (moves.some((m) => m.to[0] === k[0] && m.to[1] === k[1])) return true;
    }
  }
  return false;
}

function legalDropCells(position, side, type) {
  const out = [];
  for (let r = 0; r < BOARD_SIZE; r += 1) {
    for (let c = 0; c < BOARD_SIZE; c += 1) {
      if (position.board[r][c]) continue;
      if (type === "P") {
        const lastRow = side === HUMAN ? 0 : 8;
        if (r === lastRow) continue;
        let hasPawn = false;
        for (let rr = 0; rr < BOARD_SIZE; rr += 1) {
          const p = position.board[rr][c];
          if (p && p.side === side && p.type === "P" && !p.promoted) {
            hasPawn = true;
            break;
          }
        }
        if (hasPawn) continue;
      }
      if (type === "L" && r === (side === HUMAN ? 0 : 8)) continue;
      if (type === "N" && (side === HUMAN ? r <= 1 : r >= 7)) continue;
      out.push([r, c]);
    }
  }
  return out;
}

function applyMove(position, move) {
  const next = cloneState(position);
  if (move.drop) {
    next.hands[position.turn][move.type] -= 1;
    next.board[move.to[0]][move.to[1]] = { side: position.turn, type: move.type, promoted: false };
  } else {
    const [fr, fc] = move.from;
    const [tr, tc] = move.to;
    const piece = { ...next.board[fr][fc] };
    const target = next.board[tr][tc];
    next.board[fr][fc] = null;
    if (target) {
      next.hands[position.turn][target.type] += 1;
    }
    if (move.promote) piece.promoted = true;
    next.board[tr][tc] = piece;
  }
  next.turn *= -1;
  return next;
}

function legalMoves(position, side) {
  const pseudo = [];
  for (let r = 0; r < BOARD_SIZE; r += 1) {
    for (let c = 0; c < BOARD_SIZE; c += 1) {
      const p = position.board[r][c];
      if (!p || p.side !== side) continue;
      pieceMoves(position.board, r, c).forEach((m) => {
        const [tr] = m.to;
        const enteringZone = promotionZone(side, tr) || promotionZone(side, r);
        if (canPromote(p) && enteringZone) {
          if (mustPromote(p, tr)) {
            pseudo.push({ ...m, promote: true });
          } else {
            pseudo.push({ ...m, promote: false });
            pseudo.push({ ...m, promote: true });
          }
        } else {
          pseudo.push({ ...m, promote: false });
        }
      });
    }
  }
  Object.entries(position.hands[side]).forEach(([type, count]) => {
    if (count <= 0) return;
    legalDropCells(position, side, type).forEach(([r, c]) => {
      pseudo.push({ drop: true, type, to: [r, c] });
    });
  });

  return pseudo.filter((mv) => {
    const moved = applyMove({ ...position, turn: side }, mv);
    moved.turn = side;
    return !inCheck(moved, side);
  });
}

function evaluate(position) {
  let score = 0;
  for (let r = 0; r < BOARD_SIZE; r += 1) {
    for (let c = 0; c < BOARD_SIZE; c += 1) {
      const p = position.board[r][c];
      if (!p) continue;
      let v = VALUES[p.type];
      if (p.promoted && p.type !== "K" && p.type !== "G") v += 120;
      score += v * (p.side === AI ? 1 : -1);
    }
  }
  [AI, HUMAN].forEach((side) => {
    Object.entries(position.hands[side]).forEach(([type, count]) => {
      score += VALUES[type] * count * (side === AI ? 0.95 : -0.95);
    });
  });
  return score;
}

function minimax(position, depth, alpha, beta, maximizing) {
  const currentSide = maximizing ? AI : HUMAN;
  const moves = legalMoves({ ...position, turn: currentSide }, currentSide);

  if (depth === 0 || moves.length === 0) {
    if (moves.length === 0) {
      if (inCheck({ ...position, turn: currentSide }, currentSide)) {
        return maximizing ? -999999 : 999999;
      }
    }
    return evaluate(position);
  }

  if (maximizing) {
    let best = -Infinity;
    for (const mv of moves) {
      const next = applyMove({ ...position, turn: AI }, mv);
      const score = minimax(next, depth - 1, alpha, beta, false);
      best = Math.max(best, score);
      alpha = Math.max(alpha, score);
      if (beta <= alpha) break;
    }
    return best;
  }

  let best = Infinity;
  for (const mv of moves) {
    const next = applyMove({ ...position, turn: HUMAN }, mv);
    const score = minimax(next, depth - 1, alpha, beta, true);
    best = Math.min(best, score);
    beta = Math.min(beta, score);
    if (beta <= alpha) break;
  }
  return best;
}

function aiThink() {
  const depthMap = { 1: 1, 2: 2, 3: 3 };
  const depth = depthMap[Number(difficultyEl.value)] || 2;
  const moves = legalMoves(state, AI);
  if (moves.length === 0) {
    finishGame(HUMAN, "AIに指し手がありません。あなたの勝ち！");
    return;
  }

  let bestMove = moves[0];
  let bestScore = -Infinity;
  for (const mv of moves) {
    const next = applyMove({ ...state, turn: AI }, mv);
    const score = minimax(next, depth - 1, -Infinity, Infinity, false);
    if (score > bestScore || (score === bestScore && Math.random() < 0.2)) {
      bestScore = score;
      bestMove = mv;
    }
  }

  state = applyMove({ ...state, turn: AI }, bestMove);
  checkWinAfterMove();
  render();
}

function setMessage(text) {
  messageEl.textContent = text;
}

function finishGame(winner, text) {
  state.winner = winner;
  setMessage(text);
  render();
}

function checkWinAfterMove() {
  const humanKing = kingPos(state.board, HUMAN);
  const aiKing = kingPos(state.board, AI);
  if (!humanKing) {
    finishGame(AI, "あなたの王が取られました。AIの勝ちです。");
    return;
  }
  if (!aiKing) {
    finishGame(HUMAN, "AIの王を取りました！あなたの勝ちです。");
    return;
  }
  const moves = legalMoves(state, state.turn);
  if (moves.length === 0) {
    finishGame(state.turn * -1, state.turn === HUMAN ? "詰みです。AIの勝ち。" : "詰みです。あなたの勝ち！");
  }
}

function selectCell(r, c) {
  if (state.winner || state.turn !== HUMAN) return;
  const piece = state.board[r][c];

  if (selected?.dropType) {
    const valid = possibleMoves.some((m) => m.drop && m.to[0] === r && m.to[1] === c);
    if (!valid) {
      selected = null;
      possibleMoves = [];
      render();
      return;
    }
    const move = { drop: true, type: selected.dropType, to: [r, c] };
    state = applyMove(state, move);
    selected = null;
    possibleMoves = [];
    checkWinAfterMove();
    render();
    if (!state.winner) {
      setTimeout(() => {
        if (!state.winner) {
          renderThinking();
          setTimeout(aiThink, 80);
        }
      }, 80);
    }
    return;
  }

  if (selected?.from) {
    const candidates = possibleMoves.filter((m) => !m.drop && m.to[0] === r && m.to[1] === c);
    if (candidates.length > 0) {
      let move = candidates[0];
      if (candidates.length > 1) {
        const wantsPromote = window.confirm("成りますか？\nOK: 成る / キャンセル: 成らない");
        move = candidates.find((m) => m.promote === wantsPromote) || candidates[0];
      }
      state = applyMove(state, move);
      selected = null;
      possibleMoves = [];
      checkWinAfterMove();
      render();
      if (!state.winner) {
        setTimeout(() => {
          renderThinking();
          setTimeout(aiThink, 80);
        }, 80);
      }
      return;
    }
  }

  if (piece && piece.side === HUMAN) {
    selected = { from: [r, c] };
    possibleMoves = legalMoves(state, HUMAN).filter((m) => !m.drop && m.from[0] === r && m.from[1] === c);
  } else {
    selected = null;
    possibleMoves = [];
  }
  render();
}

function chooseHandPiece(type) {
  if (state.winner || state.turn !== HUMAN || state.hands[HUMAN][type] <= 0) return;
  selected = { dropType: type };
  possibleMoves = legalMoves(state, HUMAN).filter((m) => m.drop && m.type === type);
  render();
}

function renderThinking() {
  turnLabelEl.textContent = "AIが考え中...";
}

function renderHands() {
  const renderOne = (el, side) => {
    el.innerHTML = "";
    Object.entries(state.hands[side]).forEach(([type, count]) => {
      if (count <= 0) return;
      const btn = document.createElement("button");
      btn.className = "hand-piece";
      if (side === HUMAN && selected?.dropType === type) btn.classList.add("selected");
      btn.textContent = `${PIECE_LABEL[type]}×${count}`;
      btn.disabled = side !== HUMAN || state.turn !== HUMAN || Boolean(state.winner);
      if (side === HUMAN) {
        btn.addEventListener("click", () => chooseHandPiece(type));
      }
      el.appendChild(btn);
    });
  };

  renderOne(aiHandEl, AI);
  renderOne(playerHandEl, HUMAN);
}

function renderBoard() {
  boardEl.innerHTML = "";
  for (let r = 0; r < BOARD_SIZE; r += 1) {
    for (let c = 0; c < BOARD_SIZE; c += 1) {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "cell";
      const piece = state.board[r][c];
      if (selected?.from?.[0] === r && selected.from[1] === c) cell.classList.add("selected");
      if (possibleMoves.some((m) => m.to[0] === r && m.to[1] === c)) {
        cell.classList.add(selected?.dropType ? "drop" : "selectable");
      }
      if (piece) {
        const token = document.createElement("div");
        token.className = `piece ${piece.side === AI ? "ai" : "human"}`;
        token.textContent = `${piece.promoted ? "成" : ""}${PIECE_LABEL[piece.type]}`;
        cell.appendChild(token);
      }
      cell.addEventListener("click", () => selectCell(r, c));
      boardEl.appendChild(cell);
    }
  }
}

function render() {
  if (state.winner) {
    turnLabelEl.textContent = state.winner === HUMAN ? "あなたの勝利" : "AIの勝利";
  } else {
    turnLabelEl.textContent = state.turn === HUMAN ? "あなたの手番です" : "AIの手番です";
  }
  renderHands();
  renderBoard();
}

restartEl.addEventListener("click", initGame);

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    selected = null;
    possibleMoves = [];
    render();
  }
});

initGame();
