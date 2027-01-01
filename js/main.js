const app = document.getElementById('app');
const params = new URLSearchParams(location.search);
const code = params.get('sala');
if (params.has('telefono')) (await import('./player.js')).startPlayer(app, 'DEMO', { preview: true });
else if (code) (await import('./player.js')).startPlayer(app, code.toUpperCase());
else home();

// inicio del iPad: cuántos juegan y cómo
function home() {
  let players = +localStorage.getItem('jugadores') || 10, mode = localStorage.getItem('modo') || 'pairs';
  app.innerHTML = `<div id="home"><img src="art/portada.webp" alt="¡Con todo, güero!">
    <div class="menu">
      <div class="fila"><span>¿Cuántos juegan?</span><button id="menos">➖</button><b id="n"></b><button id="mas">➕</button></div>
      <div class="fila modos"><button data-m="pairs">👫 Parejas</button><button data-m="solo">🧍 Individual</button></div>
      <button id="h">▶️ ¡A jugar!</button>
      <div class="fila chico"><button id="codigo">📱 Tengo un código</button><button id="d">👀 Demo</button></div>
      <div class="fila" id="entrar" hidden><input id="c" maxlength="4" placeholder="CÓDIGO"><button id="j">Entrar</button></div>
    </div></div>`;
  const $ = s => app.querySelector(s);
  const draw = () => {
    $('#n').textContent = players;
    app.querySelectorAll('[data-m]').forEach(b => b.classList.toggle('on', b.dataset.m === mode));
    localStorage.setItem('jugadores', players); localStorage.setItem('modo', mode);
  };
  $('#menos').onclick = () => { players = Math.max(1, players - 1); draw(); };
  $('#mas').onclick = () => { players = Math.min(10, players + 1); draw(); };
  app.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { mode = b.dataset.m; draw(); });
  $('#h').onclick = async () => (await import('./host.js')).startHost(app, { players, mode });
  $('#d').onclick = async () => (await import('./host.js')).startHost(app, { demo: true });
  $('#codigo').onclick = () => { $('#entrar').hidden = false; $('#c').focus(); };
  $('#j').onclick = () => {
    const c = $('#c').value.trim().toUpperCase();
    if (c.length === 4) { params.set('sala', c); location.search = params; }
  };
  draw();
  // ?demo abre la demo directo
  if (params.has('demo')) $('#d').click();
}
