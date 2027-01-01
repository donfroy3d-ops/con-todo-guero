// Ventanas de instrucciones con puros dibujos, para quienes todavía no leen.
const SLIDES = [
  ['📱 👉 🕹️', 'Muévete con el círculo'],
  ['🫓 ➜ 🐖 ➜ 🌿', 'Primero tortilla, luego carne y lo demás'],
  ['🌮 ➜ 🍽️', 'Entrega en la mesa de tu color'],
  ['🥛 🌺 ➜ 🍽️', 'Las bebidas van solas'],
  ['⭐ ⏱️ 40', 'Cliente VIP de tu equipo: vale triple'],
  ['🛼 💰 🌶️ ⭐', 'Recoge premios del piso'],
  ['💡 ➜ 🌑', 'Si se apaga la luz, ya no hay carne'],
];

export function showTutorial(host, done, last = '▶️ ¡A practicar!') {
  const box = document.createElement('div');
  box.className = 'tutorial';
  host.append(box);
  let i = 0;
  const draw = () => {
    const [art, text] = SLIDES[i];
    box.innerHTML = `<div class="slide"><button class="close">✖️</button><div class="art">${art}</div><div class="say">${text}</div>
      <div class="dots">${SLIDES.map((_, k) => k === i ? '🟡' : '⚪').join('')}</div>
      <div class="nav"><button class="back" ${i ? '' : 'disabled'}>⬅️</button><button class="next">${i < SLIDES.length - 1 ? '➡️' : last}</button></div></div>`;
    box.querySelector('.close').onclick = () => box.remove();
    box.querySelector('.back').onclick = () => { i--; draw(); };
    box.querySelector('.next').onclick = () => { if (++i < SLIDES.length) return draw(); box.remove(); done(); };
  };
  draw();
}
