/* Calas scanner: finds a sheet of paper in a photo, straightens it and takes the shadows out. Plain functions on RGBA pixels
 * ({ width, height, data }, like ImageData), so it runs in the browser (window.CalasScan) and in Node. Nothing is sent anywhere.
 *   CalasScan.scan(photo)             the clean, straight page, or null when it is not sure where the paper is
 *   CalasScan.findPaperCorners(photo) the four corners only, or null
 * This file is the source: edit it here.
 *
 * Adapted from the document scanner in https://github.com/AhmedTrb/curiosity-lab-visuals (edges, hough, quads, homography, clean):
 *
 * MIT License
 *
 * Copyright (c) 2026 Ahmed Trabelsi
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
var CalasScan = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  var calas_exports = {};
  __export(calas_exports, {
    findPaperCorners: () => findPaperCorners,
    scan: () => scan
  });

  var SMOOTHING = 1.2;
  var WEAK_SHARE = 0.5;
  var SLOPE_TO_JUMP = Math.sqrt(2 * Math.PI) * Math.hypot(SMOOTHING, 0.75);
  var GRAIN_SHARE = 0.3;
  var ABOVE_GRAIN = 4;
  var LOWEST_CUTOFF = 14;
  var HIGHEST_CUTOFF = 90;
  function toGray({ width, height, data }) {
    const gray = new Float32Array(width * height);
    for (let i = 0; i < gray.length; i++) {
      gray[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
    }
    return { width, height, data: gray };
  }
  function shareOut(from, to) {
    const first = Int32Array.from({ length: from }, (_, i) => Math.min(to - 1, Math.floor(i * to / from)));
    const share = Float64Array.from({ length: from }, (_, i) => {
      const isLast = first[i] === to - 1;
      return isLast ? 1 : Math.min(1, (first[i] + 1) * from / to - i);
    });
    return { first, share };
  }
  function shrink(pixels, longest) {
    const by = Math.min(1, longest / Math.max(pixels.width, pixels.height));
    if (by === 1) return pixels;
    const width = Math.max(1, Math.round(pixels.width * by));
    const height = Math.max(1, Math.round(pixels.height * by));
    const sums = new Float64Array(width * height * 3);
    const columns = shareOut(pixels.width, width);
    const rows = shareOut(pixels.height, height);
    const row = new Float64Array((width + 1) * 3);
    for (let y = 0; y < pixels.height; y++) {
      row.fill(0);
      for (let x = 0; x < pixels.width; x++) {
        const from = (y * pixels.width + x) * 4;
        const to2 = columns.first[x] * 3;
        const share2 = columns.share[x];
        for (let c = 0; c < 3; c++) {
          const value = pixels.data[from + c];
          row[to2 + c] += value * share2;
          row[to2 + 3 + c] += value * (1 - share2);
        }
      }
      const to = rows.first[y] * width * 3;
      const share = rows.share[y];
      for (let i = 0; i < width * 3; i++) {
        sums[to + i] += row[i] * share;
        if (share < 1) sums[to + width * 3 + i] += row[i] * (1 - share);
      }
    }
    const area = pixels.width / width * (pixels.height / height);
    const data = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < width * height; i++) {
      for (let c = 0; c < 3; c++) data[i * 4 + c] = sums[i * 3 + c] / area;
      data[i * 4 + 3] = 255;
    }
    return { width, height, data };
  }
  function blur({ width, height, data }, sigma) {
    const reach = Math.ceil(sigma * 3);
    const weights = Float32Array.from({ length: reach * 2 + 1 }, (_, i) => Math.exp(-((i - reach) ** 2) / (2 * sigma * sigma)));
    const total = weights.reduce((sum, w) => sum + w, 0);
    const pass = (from, length, lines, step, nextLine) => {
      const out = new Float32Array(from.length);
      for (let line = 0; line < lines; line++) {
        for (let i = 0; i < length; i++) {
          let sum = 0;
          if (i >= reach && i < length - reach) {
            let at = line * nextLine + (i - reach) * step;
            for (let k = 0; k <= reach * 2; k++, at += step) sum += from[at] * weights[k];
            out[line * nextLine + i * step] = sum / total;
            continue;
          }
          for (let k = -reach; k <= reach; k++) {
            const at = i + k < 0 ? 0 : i + k >= length ? length - 1 : i + k;
            sum += from[line * nextLine + at * step] * weights[k + reach];
          }
          out[line * nextLine + i * step] = sum / total;
        }
      }
      return out;
    };
    return { width, height, data: pass(pass(data, width, height, 1, width), height, width, width, 1) };
  }
  function findEdges(gray) {
    const { width, height } = gray;
    const { data } = blur(gray, SMOOTHING);
    const slopeX = new Float32Array(data.length);
    const slopeY = new Float32Array(data.length);
    const slope = new Float32Array(data.length);
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const i = y * width + x;
        const [a, b, c] = [data[i - width - 1], data[i - width], data[i - width + 1]];
        const [d, f] = [data[i - 1], data[i + 1]];
        const [g, h, k] = [data[i + width - 1], data[i + width], data[i + width + 1]];
        slopeX[i] = (c + 2 * f + k - a - 2 * d - g) / 8;
        slopeY[i] = (g + 2 * h + k - a - 2 * b - c) / 8;
        slope[i] = Math.hypot(slopeX[i], slopeY[i]);
      }
    }
    const strength = new Float32Array(data.length);
    const angle = new Float32Array(data.length);
    for (let y = 2; y < height - 2; y++) {
      for (let x = 2; x < width - 2; x++) {
        const i = y * width + x;
        const here = slope[i];
        if (here < 0.01) continue;
        const [sx, sy] = [slopeX[i], slopeY[i]];
        const isSteep = Math.abs(sy) > Math.abs(sx);
        const along = isSteep ? Math.sign(sy) * width : Math.sign(sx);
        const aside = isSteep ? Math.sign(sx) : Math.sign(sy) * width;
        const t = isSteep ? Math.abs(sx / sy) : Math.abs(sy / sx);
        const ahead = slope[i + along] * (1 - t) + slope[i + along + aside] * t;
        const back = slope[i - along] * (1 - t) + slope[i - along - aside] * t;
        if (here > ahead && here >= back) {
          strength[i] = here * SLOPE_TO_JUMP;
          angle[i] = Math.atan2(sy, sx);
        }
      }
    }
    return { width, height, strength, angle };
  }
  function edgesAbove({ width, height, strength }, cutoff) {
    const on = new Uint8Array(strength.length);
    const weak = Math.max(cutoff * WEAK_SHARE, Number.MIN_VALUE);
    const queue = [];
    for (let i = 0; i < strength.length; i++) {
      if (strength[i] >= cutoff && strength[i] > 0) {
        on[i] = 1;
        queue.push(i);
      }
    }
    while (queue.length > 0) {
      const i = queue.pop();
      const x = i % width;
      const y = (i - x) / width;
      for (let ny = Math.max(0, y - 1); ny <= Math.min(height - 1, y + 1); ny++) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(width - 1, x + 1); nx++) {
          const next = ny * width + nx;
          if (on[next] || strength[next] < weak) continue;
          on[next] = 1;
          queue.push(next);
        }
      }
    }
    return on;
  }
  function pickCutoff({ strength }) {
    const ridges = strength.filter((value) => value > 0).sort();
    if (ridges.length === 0) return LOWEST_CUTOFF;
    const usual = ridges[Math.floor(ridges.length * GRAIN_SHARE)];
    return Math.round(Math.min(HIGHEST_CUTOFF, Math.max(LOWEST_CUTOFF, usual * ABOVE_GRAIN)));
  }

  var ANGLES = 180;
  var APART = { columns: 2, rows: 4 };
  var FEWEST_VOTES = 12;
  var OWN_SPREAD = 12;
  function emptyBoard(width, height) {
    const reach = Math.ceil(Math.hypot(width, height) / 2);
    const distances = reach * 2 + 1;
    return { angles: ANGLES, distances, reach, votes: new Float32Array(ANGLES * distances) };
  }
  var angleOf = (board, column) => column * Math.PI / board.angles;
  function castVotes(dots, width, height) {
    const board = emptyBoard(width, height);
    const { angles, reach, votes } = board;
    const cos = Float32Array.from({ length: angles }, (_, column) => Math.cos(angleOf(board, column)));
    const sin = Float32Array.from({ length: angles }, (_, column) => Math.sin(angleOf(board, column)));
    for (let i = 0; i < dots.length; i++) {
      if (!dots[i]) continue;
      const x = i % width + 0.5 - width / 2;
      const y = Math.floor(i / width) + 0.5 - height / 2;
      for (let column = 0; column < angles; column++) {
        votes[Math.round(x * cos[column] + y * sin[column] + reach) * angles + column]++;
      }
    }
    return board;
  }
  function castOwnVotes(dots, { width, height, angle }) {
    const boards = [emptyBoard(width, height), emptyBoard(width, height)];
    const { angles, reach } = boards[0];
    const cos = Float32Array.from({ length: angles }, (_, column) => Math.cos(angleOf(boards[0], column)));
    const sin = Float32Array.from({ length: angles }, (_, column) => Math.sin(angleOf(boards[0], column)));
    for (let i = 0; i < dots.length; i++) {
      if (!dots[i]) continue;
      const x = i % width + 0.5 - width / 2;
      const y = Math.floor(i / width) + 0.5 - height / 2;
      const own = Math.round(angle[i] / Math.PI * angles) + 2 * angles;
      for (let turned = own - OWN_SPREAD; turned <= own + OWN_SPREAD; turned++) {
        const column = turned % angles;
        const { votes } = boards[Math.floor(turned / angles) % 2 === 0 ? 0 : 1];
        votes[Math.round(x * cos[column] + y * sin[column] + reach) * angles + column]++;
      }
    }
    return boards;
  }
  function lineAt(board, column, row) {
    return {
      angle: angleOf(board, column),
      distance: row - board.reach,
      votes: board.votes[row * board.angles + column] ?? 0
    };
  }
  function votesFor(board, line) {
    const { column, row } = cellOf(board, line);
    let most = 0;
    for (const c of [Math.floor(column), Math.ceil(column)]) {
      for (const r of [Math.floor(row), Math.ceil(row)]) {
        const isOver = c >= board.angles;
        most = Math.max(most, lineAt(board, isOver ? 0 : c, isOver ? board.distances - 1 - r : r).votes);
      }
    }
    return most;
  }
  function cellOf(board, { angle, distance: distance3 }) {
    return { column: angle / Math.PI * board.angles, row: distance3 + board.reach };
  }
  function findLines(board, limit) {
    const { angles, distances, votes } = board;
    const near = new Float32Array(votes.length);
    for (let i = angles; i < votes.length - angles; i++) {
      near[i] = votes[i] + 0.5 * (votes[i - angles] + votes[i + angles]);
    }
    const at = (column, row) => {
      const isOver = column < 0 || column >= angles;
      const c = isOver ? (column + angles) % angles : column;
      const r = isOver ? distances - 1 - row : row;
      return r < 0 || r >= distances ? 0 : near[r * angles + c];
    };
    const isPeak = (column, row) => {
      const here = near[row * angles + column];
      for (let dr = -APART.rows / 2; dr <= APART.rows / 2; dr++) {
        for (let dc = -APART.columns / 2; dc <= APART.columns / 2; dc++) {
          const there = at(column + dc, row + dr);
          if (there > here || there === here && (dr < 0 || dr === 0 && dc < 0)) return false;
        }
      }
      return true;
    };
    const peaks = [];
    for (let i = 0; i < near.length; i++) {
      if (near[i] < FEWEST_VOTES) continue;
      const column = i % angles;
      const row = Math.floor(i / angles);
      if (isPeak(column, row)) peaks.push({ column, row, size: near[i] });
    }
    peaks.sort((a, b) => b.size - a.size);
    const kept = [];
    for (const peak of peaks) {
      if (kept.length === limit) break;
      const isTaken = kept.some((other) => {
        const turn2 = Math.abs(peak.column - other.column);
        const isOver = turn2 > angles / 2;
        const row = isOver ? distances - 1 - other.row : other.row;
        return (isOver ? angles - turn2 : turn2) <= APART.columns && Math.abs(peak.row - row) <= APART.rows;
      });
      if (!isTaken) kept.push(peak);
    }
    return kept.map(({ column, row }) => lineAt(board, column, row));
  }

  var PEAKS = 120;
  var LINES = 84;
  var LINES_ONE_WAY = 48;
  var ONE_WAY = Math.cos(25 * Math.PI / 180);
  var MOST_CANDIDATES = 8;
  var NEAR = 2;
  var ROUGHLY_NEAR = 3;
  var FEWEST_DOTS = 8;
  var SAME_WAY = Math.cos(22 * Math.PI / 180);
  var MOST_LEAN = 42 * Math.PI / 180;
  var SHARPEST = Math.sin(48 * Math.PI / 180);
  var SMALLEST_AREA = 0.04;
  var SHORTEST_SIDE = 0.1;
  var OUTSIDE = 0.012;
  var CORNER_GAP = 3;
  var SAME_SHAPE = 0.08;
  var WEAKEST_SIDE_WEIGHT = 0.4;
  var SIZE_BONUS = 0.55;
  var DARK_PAGE_PENALTY = 0.2;
  var LEAST_EDGE = 0.12;
  var WORTH_KEEPING = 0.4;
  var COMPLETE_SIDE = 0.8;
  var LOOK_AGAIN = 0.45;
  var FAINTEST_CUTOFF = 9;
  var CLEARLY_BETTER = 0.03;
  var SURE = { score: 0.6, weakestSide: 0.5 };
  var distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
  var turn = (a, b, c) => (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
  function areaOf([p, q, r, s]) {
    return ((r.x - p.x) * (s.y - q.y) - (r.y - p.y) * (s.x - q.x)) / 2;
  }
  function orderCorners(corners) {
    const middle = { x: corners.reduce((sum, c) => sum + c.x, 0) / 4, y: corners.reduce((sum, c) => sum + c.y, 0) / 4 };
    const around = [...corners].sort(
      (a, b) => Math.atan2(a.y - middle.y, a.x - middle.x) - Math.atan2(b.y - middle.y, b.x - middle.x)
    );
    const ways = [0, 1, 2, 3].map((start) => {
      const at = (i) => around[(start + i) % 4];
      return [at(0), at(1), at(2), at(3)];
    });
    const rightward = ([p, q, r, s]) => (q.x - p.x) / (distance(p, q) || 1) + (r.x - s.x) / (distance(s, r) || 1);
    return ways.reduce((best, way) => rightward(way) > rightward(best) + 1e-9 ? way : best);
  }
  function alongLine({ edges, on }, line, near, visit) {
    const { width, height, angle } = edges;
    const [cos, sin] = [Math.cos(line.angle), Math.sin(line.angle)];
    const reach = Math.ceil(Math.hypot(width, height) / 2);
    const startX = width / 2 + line.distance * cos;
    const startY = height / 2 + line.distance * sin;
    for (let place = 0; place <= reach * 2; place++) {
      const t = place - reach;
      for (let off = -near; off <= near; off++) {
        const x = Math.floor(startX - t * sin + off * cos);
        const y = Math.floor(startY + t * cos + off * sin);
        if (x < 0 || y < 0 || x >= width || y >= height) continue;
        const i = y * width + x;
        if (!on[i]) continue;
        const way = Math.cos(angle[i] - line.angle);
        if (Math.abs(way) >= SAME_WAY) visit(place, x + 0.5, y + 0.5, way);
      }
    }
  }
  function fitLine(dots, line, way, near) {
    const same = [];
    alongLine(dots, line, near, (_, x2, y2, dotWay) => {
      if (dotWay * way > 0) same.push({ x: x2, y: y2 });
    });
    if (same.length < FEWEST_DOTS) return line;
    const x = same.reduce((sum, dot2) => sum + dot2.x, 0) / same.length;
    const y = same.reduce((sum, dot2) => sum + dot2.y, 0) / same.length;
    let [xx, xy, yy] = [0, 0, 0];
    for (const dot2 of same) {
      xx += (dot2.x - x) ** 2;
      xy += (dot2.x - x) * (dot2.y - y);
      yy += (dot2.y - y) ** 2;
    }
    let angle = 0.5 * Math.atan2(2 * xy, xx - yy) + Math.PI / 2;
    if (Math.cos(angle - line.angle) < 0) angle -= Math.PI;
    if (Math.abs(angle - line.angle) > 0.06) return line;
    const { width, height } = dots.edges;
    return { ...line, angle, distance: (x - width / 2) * Math.cos(angle) + (y - height / 2) * Math.sin(angle) };
  }
  function track(dots, line) {
    const reach = Math.ceil(Math.hypot(dots.edges.width, dots.edges.height) / 2);
    const growing = new Uint16Array(reach * 2 + 2);
    const fading = new Uint16Array(reach * 2 + 2);
    alongLine(dots, line, NEAR, (place, _x, _y, way) => {
      if (way > 0) growing[place + 1] = 1;
      else fading[place + 1] = 1;
    });
    for (let i = 1; i < growing.length; i++) {
      growing[i] += growing[i - 1];
      fading[i] += fading[i - 1];
    }
    return { line, cos: Math.cos(line.angle), sin: Math.sin(line.angle), growing, fading };
  }
  function bestStretch({ growing, fading }) {
    let best = 0;
    for (const counts of [growing, fading]) {
      let run = 0;
      for (let i = 1; i < counts.length; i++) {
        run = Math.max(0, run + (counts[i] > counts[i - 1] ? 1 : -1));
        best = Math.max(best, run);
      }
    }
    return best;
  }
  var peakTracks = (dots, board, way) => findLines(board, PEAKS).map((line) => track(dots, fitLine(dots, fitLine(dots, line, way, ROUGHLY_NEAR), way, NEAR)));
  function isSameLine(a, b) {
    const way = a.cos * b.cos + a.sin * b.sin;
    return Math.abs(way) > 0.9995 && Math.abs(a.line.distance - Math.sign(way) * b.line.distance) < 1.5;
  }
  function findCrossings(tracks, width, height) {
    const margin = OUTSIDE * Math.max(width, height);
    return tracks.flatMap(
      (a) => tracks.map((b) => {
        const size = a.cos * b.sin - a.sin * b.cos;
        if (Math.abs(size) < SHARPEST) return void 0;
        const x = (a.line.distance * b.sin - b.line.distance * a.sin) / size;
        const y = (b.line.distance * a.cos - a.line.distance * b.cos) / size;
        return Math.abs(x) > width / 2 + margin || Math.abs(y) > height / 2 + margin ? void 0 : { x, y };
      })
    );
  }
  function sideBetween(track2, from, to, reach) {
    const a = from.y * track2.cos - from.x * track2.sin + reach;
    const b = to.y * track2.cos - to.x * track2.sin + reach;
    const start = Math.max(0, Math.round(Math.min(a, b)) + CORNER_GAP);
    const end = Math.min(reach * 2 + 1, Math.round(Math.max(a, b)) - CORNER_GAP);
    const length = Math.max(1, end - start);
    const growing = Math.max(0, track2.growing[end] - track2.growing[start]) / length;
    const fading = Math.max(0, track2.fading[end] - track2.fading[start]) / length;
    return { track: track2, from, to, length, growing, fading };
  }
  function judge(sides, width, height) {
    const [p, q, r, s] = [sides[0].from, sides[1].from, sides[2].from, sides[3].from];
    const area = Math.abs(areaOf([p, q, r, s]));
    if (area < SMALLEST_AREA * width * height) return void 0;
    const way = Math.sign(turn(p, q, r));
    if (turn(q, r, s) * way <= 0 || turn(r, s, p) * way <= 0 || turn(s, p, q) * way <= 0) return void 0;
    const x = (p.x + q.x + r.x + s.x) / 4;
    const y = (p.y + q.y + r.y + s.y) / 4;
    const total = sides[0].length + sides[1].length + sides[2].length + sides[3].length;
    const shares = (isDark2) => {
      const share = ({ track: { cos, sin, line }, growing, fading }) => x * cos + y * sin > line.distance !== isDark2 ? growing : fading;
      return [share(sides[0]), share(sides[1]), share(sides[2]), share(sides[3])];
    };
    const sum = (parts) => parts.reduce((all, part, i) => all + part * sides[i].length, 0) / total;
    const [bright, dark] = [shares(false), shares(true)];
    const isDark = sum(dark) - DARK_PAGE_PENALTY > sum(bright);
    const best = isDark ? dark : bright;
    const score = sum(best);
    if (score < WORTH_KEEPING) return void 0;
    const rank = score * (1 - WEAKEST_SIDE_WEIGHT) + Math.min(...best) * WEAKEST_SIDE_WEIGHT + SIZE_BONUS * Math.sqrt(area / (width * height)) - (isDark ? DARK_PAGE_PENALTY : 0);
    const place = (spot) => ({
      x: Math.min(width, Math.max(0, spot.x + width / 2)),
      y: Math.min(height, Math.max(0, spot.y + height / 2))
    });
    return { quad: [place(p), place(q), place(r), place(s)], score, sides: best, rank };
  }
  function tryShapes(tracks, width, height) {
    const reach = Math.ceil(Math.hypot(width, height) / 2);
    const count = tracks.length;
    const shortest = SHORTEST_SIDE * Math.min(width, height);
    const crossings = findCrossings(tracks, width, height);
    const isOpposite = (a, b) => Math.abs(a.cos * b.cos + a.sin * b.sin) > Math.cos(MOST_LEAN);
    const shapes = [];
    for (let i = 0; i < count; i++) {
      for (let j = i + 1; j < count; j++) {
        if (!isOpposite(tracks[i], tracks[j])) continue;
        const joins = [];
        for (let k = i + 1; k < count; k++) {
          const from = crossings[i * count + k];
          const to = crossings[j * count + k];
          if (!from || !to || distance(from, to) < shortest) continue;
          const side = sideBetween(tracks[k], from, to, reach);
          if (Math.max(side.growing, side.fading) >= LEAST_EDGE) joins.push(side);
        }
        for (let a = 0; a < joins.length; a++) {
          for (let b = a + 1; b < joins.length; b++) {
            const [left, right] = [joins[a], joins[b]];
            if (!isOpposite(left.track, right.track)) continue;
            if (distance(left.from, right.from) < shortest || distance(left.to, right.to) < shortest) continue;
            const first = sideBetween(tracks[i], left.from, right.from, reach);
            const second = sideBetween(tracks[j], right.to, left.to, reach);
            if (Math.max(first.growing, first.fading) < LEAST_EDGE || Math.max(second.growing, second.fading) < LEAST_EDGE) continue;
            const shape = judge([first, right, second, { ...left, from: left.to, to: left.from }], width, height);
            if (shape) shapes.push(shape);
          }
        }
      }
    }
    return shapes;
  }
  function inOrder({ quad, score, sides }) {
    const ordered = orderCorners(quad);
    const shareOf = (a, b) => {
      const [i, j] = [quad.indexOf(a), quad.indexOf(b)];
      return sides[(i + 1) % 4 === j ? i : j];
    };
    const [p, q, r, s] = ordered;
    return { quad: ordered, score, sides: [shareOf(p, q), shareOf(q, r), shareOf(r, s), shareOf(s, p)] };
  }
  function pickDifferent(shapes, diagonal) {
    const kept = [];
    for (const shape of shapes) {
      if (kept.length === MOST_CANDIDATES) break;
      const candidate = inOrder(shape);
      const isNew = kept.every(
        ({ quad }) => quad.reduce((sum, corner, i) => sum + distance(corner, candidate.quad[i]), 0) / 4 > SAME_SHAPE * diagonal
      );
      if (isNew) kept.push(candidate);
    }
    return kept;
  }
  function pickTracks(dots) {
    const [growing, fading] = castOwnVotes(dots.on, dots.edges);
    return [...peakTracks(dots, growing, 1), ...peakTracks(dots, fading, -1)].map((found) => ({ found, stretch: bestStretch(found) })).sort((a, b) => b.stretch - a.stretch).map(({ found }) => found).reduce((kept, next) => {
      const sameWay = kept.filter((other) => Math.abs(next.cos * other.cos + next.sin * other.sin) > ONE_WAY);
      const isWanted = kept.length < LINES && sameWay.length < LINES_ONE_WAY && !sameWay.some((other) => isSameLine(next, other));
      return isWanted ? [...kept, next] : kept;
    }, []);
  }
  function withVotes(board, line) {
    const turns = Math.floor(line.angle / Math.PI);
    const placed = { angle: line.angle - turns * Math.PI, distance: turns % 2 === 0 ? line.distance : -line.distance, votes: 0 };
    return { ...placed, votes: votesFor(board, placed) };
  }
  function searchAbove(edges, cutoff) {
    const on = edgesAbove(edges, cutoff);
    const tracks = pickTracks({ edges, on });
    const shapes = tryShapes(tracks, edges.width, edges.height).sort((a, b) => b.rank - a.rank);
    return { cutoff, on, tracks, shapes };
  }
  var bestRank = ({ shapes }) => shapes[0]?.rank ?? 0;
  function searchTwice(edges) {
    const usual = pickCutoff(edges);
    const first = searchAbove(edges, usual);
    const weakest = Math.min(...first.shapes[0]?.sides ?? [0]);
    const lower = Math.max(FAINTEST_CUTOFF, Math.round(usual * LOOK_AGAIN));
    if (weakest >= COMPLETE_SIDE || lower >= usual) return first;
    const second = searchAbove(edges, lower);
    return bestRank(second) > bestRank(first) + CLEARLY_BETTER ? second : first;
  }
  function findPage(small) {
    const { width, height } = small;
    const edges = findEdges(toGray(small));
    const { cutoff, on, tracks, shapes } = searchTwice(edges);
    const board = castVotes(on, width, height);
    const lines = tracks.map(({ line }) => withVotes(board, line));
    const candidates = pickDifferent(shapes, Math.hypot(width, height));
    const best = candidates[0];
    const isSure = best !== void 0 && best.score >= SURE.score && Math.min(...best.sides) >= SURE.weakestSide;
    return { small, edges, cutoff, board, lines, candidates, isSure };
  }

  var PARALLEL = 0.015;
  var FOCAL_RANGE = [0.35, 5];
  var MAX_SAMPLES = 4;
  var distance2 = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
  function rectangle(width, height) {
    return [{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: height }, { x: 0, y: height }];
  }
  function multiply(a, b) {
    const cell = (row, column) => a[row * 3] * b[column] + a[row * 3 + 1] * b[column + 3] + a[row * 3 + 2] * b[column + 6];
    return [cell(0, 0), cell(0, 1), cell(0, 2), cell(1, 0), cell(1, 1), cell(1, 2), cell(2, 0), cell(2, 1), cell(2, 2)];
  }
  function invert(h) {
    const [a, b, c, d, e, f, g, i, j] = h;
    const size = a * (e * j - f * i) - b * (d * j - f * g) + c * (d * i - e * g);
    return [
      (e * j - f * i) / size,
      (c * i - b * j) / size,
      (b * f - c * e) / size,
      (f * g - d * j) / size,
      (a * j - c * g) / size,
      (c * d - a * f) / size,
      (d * i - e * g) / size,
      (b * g - a * i) / size,
      (a * e - b * d) / size
    ];
  }
  function fromUnitSquare([p, q, r, s]) {
    const sumX = p.x - q.x + r.x - s.x;
    const sumY = p.y - q.y + r.y - s.y;
    const [ax, ay, bx, by] = [q.x - r.x, q.y - r.y, s.x - r.x, s.y - r.y];
    const size = ax * by - bx * ay;
    const g = (sumX * by - bx * sumY) / size;
    const h = (ax * sumY - sumX * ay) / size;
    return [q.x - p.x + g * q.x, s.x - p.x + h * s.x, p.x, q.y - p.y + g * q.y, s.y - p.y + h * s.y, p.y, g, h, 1];
  }
  function homographyBetween(from, to) {
    return multiply(fromUnitSquare(to), invert(fromUnitSquare(from)));
  }
  function addSample({ width, height, data }, x, y, sum) {
    const px = Math.min(Math.max(x - 0.5, 0), width - 1);
    const py = Math.min(Math.max(y - 0.5, 0), height - 1);
    const left = Math.floor(px);
    const top = Math.floor(py);
    const tx = px - left;
    const ty = py - top;
    const a = (top * width + left) * 4;
    const b = left + 1 < width ? a + 4 : a;
    const down = top + 1 < height ? width * 4 : 0;
    for (let i = 0; i < 3; i++) {
      const upper = data[a + i] * (1 - tx) + data[b + i] * tx;
      const lower = data[a + down + i] * (1 - tx) + data[b + down + i] * tx;
      sum[i] += upper * (1 - ty) + lower * ty;
    }
  }
  function resample(photo, quad, width, height, look) {
    const data = new Uint8ClampedArray(width * height * 4);
    const shrink2 = Math.max(
      distance2(quad[0], quad[1]) / width,
      distance2(quad[2], quad[3]) / width,
      distance2(quad[1], quad[2]) / height,
      distance2(quad[3], quad[0]) / height
    );
    const samples = Math.min(MAX_SAMPLES, Math.max(1, Math.round(shrink2)));
    const at = new Float64Array(2);
    const sum = new Float64Array(3);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        sum.fill(0);
        for (let i = 0; i < samples * samples; i++) {
          look(x + (i % samples + 0.5) / samples, y + (Math.floor(i / samples) + 0.5) / samples, at);
          addSample(photo, at[0], at[1], sum);
        }
        const to = (y * width + x) * 4;
        for (let i = 0; i < 3; i++) data[to + i] = sum[i] / (samples * samples);
        data[to + 3] = 255;
      }
    }
    return { width, height, data };
  }
  function flatten(pixels, quad, width, height) {
    const h = homographyBetween(rectangle(width, height), quad);
    return resample(pixels, quad, width, height, (x, y, at) => {
      const depth = h[6] * x + h[7] * y + h[8];
      at[0] = (h[0] * x + h[1] * y + h[2]) / depth;
      at[1] = (h[3] * x + h[4] * y + h[5]) / depth;
    });
  }
  var cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];
  var dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function ratioFromTilt(quad, width, height) {
    const [m1, m2, m4, m3] = quad.map(({ x, y }) => [x - width / 2, y - height / 2, 1]);
    const diagonal = cross(m1, m4);
    const k2 = dot(diagonal, m3) / dot(cross(m2, m4), m3);
    const k3 = dot(diagonal, m2) / dot(cross(m3, m4), m2);
    if (Math.abs(k2 - 1) < PARALLEL || Math.abs(k3 - 1) < PARALLEL) return void 0;
    const n2 = [k2 * m2[0] - m1[0], k2 * m2[1] - m1[1], k2 - 1];
    const n3 = [k3 * m3[0] - m1[0], k3 * m3[1] - m1[1], k3 - 1];
    const focal2 = -(n2[0] * n3[0] + n2[1] * n3[1]) / (n2[2] * n3[2]);
    const longest = Math.max(width, height);
    if (!(focal2 > (FOCAL_RANGE[0] * longest) ** 2 && focal2 < (FOCAL_RANGE[1] * longest) ** 2)) return void 0;
    const length2 = (n) => (n[0] ** 2 + n[1] ** 2) / focal2 + n[2] ** 2;
    return Math.sqrt(length2(n2) / length2(n3));
  }
  function pageRatio(quad, width, height) {
    const tilt = ratioFromTilt(quad, width, height);
    if (tilt !== void 0) return { ratio: tilt, ratioFrom: "tilt" };
    const [p, q, r, s] = quad;
    return { ratio: (distance2(p, q) + distance2(s, r)) / (distance2(p, s) + distance2(q, r)), ratioFrom: "sides" };
  }
  function moveToCopy(quad, from, to) {
    const move = ({ x, y }) => ({ x: x * to.width / from.width, y: y * to.height / from.height });
    return [move(quad[0]), move(quad[1]), move(quad[2]), move(quad[3])];
  }

  var CELLS = 66;
  var MIN_CELL = 6;
  var PAPER_SHARE = 0.25;
  var CLOSE_REACH = 3;
  var CURVE_POWER = 0.75;
  var MIN_LIGHT = 8;
  function paperColours({ width, height, data }) {
    const cell = Math.max(MIN_CELL, Math.max(width, height) / CELLS);
    const columns = Math.max(1, Math.round(width / cell));
    const rows = Math.max(1, Math.round(height / cell));
    const colours = new Float32Array(columns * rows * 3);
    const counts = new Uint32Array(256);
    const sums = new Float64Array(256 * 3);
    for (let i = 0; i < columns * rows; i++) {
      const column = i % columns;
      const row = Math.floor(i / columns);
      const [left, right] = [Math.floor(column * width / columns), Math.floor((column + 1) * width / columns)];
      const [top, bottom] = [Math.floor(row * height / rows), Math.floor((row + 1) * height / rows)];
      counts.fill(0);
      sums.fill(0);
      for (let y = top; y < bottom; y++) {
        for (let at = (y * width + left) * 4; at < (y * width + right) * 4; at += 4) {
          const level = data[at] * 77 + data[at + 1] * 150 + data[at + 2] * 29 >> 8;
          counts[level]++;
          for (let c = 0; c < 3; c++) sums[level * 3 + c] += data[at + c];
        }
      }
      const wanted = Math.max(1, (right - left) * (bottom - top) * PAPER_SHARE);
      let taken = 0;
      for (let level = 255; level >= 0 && taken < wanted; level--) {
        taken += counts[level];
        for (let c = 0; c < 3; c++) colours[i * 3 + c] += sums[level * 3 + c];
      }
      for (let c = 0; c < 3; c++) colours[i * 3 + c] /= Math.max(1, taken);
    }
    return { columns, rows, colours };
  }
  function alongLines(grid, reach, isAcross, mix) {
    const { columns, rows } = grid;
    const colours = new Float32Array(grid.colours.length);
    const values = [];
    for (let i = 0; i < colours.length; i++) {
      const c = i % 3;
      const column = Math.floor(i / 3) % columns;
      const row = Math.floor(i / 3 / columns);
      values.length = 0;
      for (let step = -reach; step <= reach; step++) {
        const x = isAcross ? Math.min(columns - 1, Math.max(0, column + step)) : column;
        const y = isAcross ? row : Math.min(rows - 1, Math.max(0, row + step));
        values.push(grid.colours[(y * columns + x) * 3 + c]);
      }
      colours[i] = mix(values);
    }
    return { columns, rows, colours };
  }
  var both = (grid, reach, mix) => alongLines(alongLines(grid, reach, true, mix), reach, false, mix);
  function findLight(pixels) {
    const { width, height } = pixels;
    const raw = paperColours(pixels);
    const filled = both(both(raw, CLOSE_REACH, (v) => Math.max(...v)), CLOSE_REACH, (v) => Math.min(...v));
    const { columns, rows, colours } = both(filled, 1, ([a, b, c]) => (a + 2 * b + c) / 4);
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      const gy = Math.min(Math.max((y + 0.5) * rows / height - 0.5, 0), rows - 1);
      const top = Math.floor(gy);
      const ty = gy - top;
      const down = top + 1 < rows ? columns * 3 : 0;
      for (let x = 0; x < width; x++) {
        const gx = Math.min(Math.max((x + 0.5) * columns / width - 0.5, 0), columns - 1);
        const left = Math.floor(gx);
        const tx = gx - left;
        const a = (top * columns + left) * 3;
        const b = left + 1 < columns ? a + 3 : a;
        const to = (y * width + x) * 4;
        for (let c = 0; c < 3; c++) {
          const upper = colours[a + c] * (1 - tx) + colours[b + c] * tx;
          const lower = colours[a + down + c] * (1 - tx) + colours[b + down + c] * tx;
          data[to + c] = upper * (1 - ty) + lower * ty;
        }
        data[to + 3] = 255;
      }
    }
    return { width, height, data };
  }
  var sCurve = (value) => 0.5 - 0.5 * Math.cos(Math.PI * value ** CURVE_POWER);
  var CURVE_STEPS = 1024;
  var CURVE = Uint8ClampedArray.from({ length: CURVE_STEPS + 1 }, (_, i) => 255 * sCurve(i / CURVE_STEPS));
  function cleanUp(pixels) {
    const light = findLight(pixels);
    const data = new Uint8ClampedArray(pixels.data.length);
    for (let i = 0; i < data.length; i++) {
      data[i] = i % 4 === 3 ? 255 : CURVE[Math.round(Math.min(1, pixels.data[i] / Math.max(MIN_LIGHT, light.data[i])) * CURVE_STEPS)];
    }
    return { light, page: { width: pixels.width, height: pixels.height, data } };
  }

  function findPaperCorners(photo) {
    const small = shrink(photo, 500);
    const finding = findPage(small);
    return finding.isSure ? moveToCopy(finding.candidates[0].quad, small, photo) : null;
  }
  function scan(photo, options = {}) {
    const { maxWidth = 1400, maxHeight = 4200, maxZoom = 3, clean = true } = options;
    const quad = findPaperCorners(photo);
    if (!quad) return null;
    const side = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const wide = Math.max(side(quad[0], quad[1]), side(quad[3], quad[2]));
    const { ratio } = pageRatio(quad, photo.width, photo.height);
    const width = Math.max(1, Math.round(Math.min(maxWidth, maxHeight * ratio, wide * maxZoom)));
    const page = flatten(photo, quad, width, Math.max(1, Math.round(width / ratio)));
    return clean ? cleanUp(page).page : page;
  }
  return __toCommonJS(calas_exports);
})();
if (typeof module !== 'undefined' && module.exports) module.exports = CalasScan;
