const app = document.getElementById('app');
const code = new URLSearchParams(location.search).get('sala');
if (new URLSearchParams(location.search).has('telefono')) (await import('./player.js')).startPlayer(app, 'DEMO', { preview: true });
else if (code) (await import('./player.js')).startPlayer(app, code.toUpperCase());
else {
  app.innerHTML = `<div class="center"><h1>¡Con todo, güero!</h1><button id="h">Crear sala (iPad)</button><button id="d">Saltar (demo)</button><div>o entra con el código</div>
    <input id="c" maxlength="4" placeholder="CÓDIGO" style="text-transform:uppercase"><button id="j">Entrar</button></div>`;
  app.querySelector('#h').onclick = async () => (await import('./host.js')).startHost(app);
  app.querySelector('#d').onclick = async () => (await import('./host.js')).startHost(app, { demo: true });
  // ?demo abre la demo directo
  if (new URLSearchParams(location.search).has('demo')) app.querySelector('#d').click();
  app.querySelector('#j').onclick = () => {
    const c = app.querySelector('#c').value.trim().toUpperCase();
    if (c.length === 4) { const q = new URLSearchParams(location.search); q.set('sala', c); location.search = q; }
  };
}
