// Marcadores guardados en este iPad (localStorage).
import { TEAMS } from './config.js';
import { esc } from './net.js';

const KEY = 'marcadores';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };

export function saveRound(g) {
  const teams = g.teams.map((t, i) => t && { color: i, names: [...g.players.values()].filter(p => p.team === i).map(p => p.name).sort(), score: t.score }).filter(Boolean);
  localStorage.setItem(KEY, JSON.stringify([...load(), { date: Date.now(), teams }].slice(-200)));
}

// tabla general: suma por pareja (los mismos nombres)
export function renderScores(el) {
  const total = new Map();
  for (const round of load()) for (const t of round.teams) {
    const k = t.names.join(' + '), row = total.get(k) || { names: k, color: t.color, score: 0, games: 0 };
    row.score += t.score; row.games++; row.color = t.color; total.set(k, row);
  }
  const rows = [...total.values()].sort((a, b) => b.score - a.score).slice(0, 10);
  el.innerHTML = rows.length ? '<b>🏆 Tabla general</b>' + rows.map((r, n) => `<div><span class="chip" style="--c:${TEAMS[r.color].color}">${['🥇', '🥈', '🥉'][n] || n + 1} ${esc(r.names)}</span> ⭐ ${r.score} · 🎮 ${r.games}</div>`).join('') + '<button class="wipe">🗑️ Borrar tabla</button>' : '';
  el.querySelector('.wipe')?.addEventListener('click', () => { if (confirm('¿Borrar todos los marcadores guardados?')) { localStorage.removeItem(KEY); renderScores(el); } });
}
