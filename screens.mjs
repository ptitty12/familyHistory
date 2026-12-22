// A deterministic ink illustration. The sign-in page loads no family data or external assets.
function tree() {
  let seed = 57;
  function rnd() {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  }
  const paths = [];
  const leaves = [];
  const point = (x,y) => Math.round(x) + ' ' + Math.round(y);
  function branch(x, y, length, angle, depth) {
    const nx = x + Math.sin(angle) * length;
    const ny = y - Math.cos(angle) * length;
    const bend = (rnd() - .5) * length * .45;
    const mid = point((x+nx)/2+bend, (y+ny)/2);
    paths.push('<path stroke-width="' + (.55 + Math.pow(depth,1.7) / 3.6).toFixed(1) +
      '" d="M' + point(x,y) + ' Q' + mid + ' ' + point(nx,ny) + '"/>');
    if (!depth) {
      for (let j = -1; j <= 1; j++) {
        const rot = Math.round(angle * 57 + j * 64 + rnd()*24);
        leaves.push('<use href="#leaf" transform="translate(' + point(nx,ny) + ') rotate(' + rot +
          ') scale(' + (.52 + .55*rnd()).toFixed(2) + ')" opacity="' + (.5 + rnd()*.5).toFixed(2) + '"/>');
      }
    } else {
      for (const side of [-1,1]) {
        branch(nx,ny,length*(.68+rnd()*.15),angle*.88+side*(.25+rnd()*.56),depth-1);
      }
    }
  }
  branch(200,297,62,.035,7);
  branch(198,263,48,-1.14,5);
  branch(200,269,48,.98,5);
  return `<svg viewBox="0 0 400 350" class="art" aria-hidden="true">
    <defs><path id="leaf" d="M0 0Q-7 -8 0 -15Q6 -7 0 0"/></defs>
    <g fill="none" stroke="#dfc39a"><circle cx="200" cy="176" r="157" opacity=".43"/>
    <circle cx="200" cy="176" r="150" stroke-dasharray="1 5" opacity=".68"/>
    <g stroke-linecap="round">${paths.join('')}</g>
    <path d="M67 297Q125 297 187 292Q201 290 221 293L333 297M97 304Q200 297 303 304M143 310H257" stroke-width="1.5"/></g>
    <g fill="#ebd5a8">${leaves.join('')}</g>
    <path fill="#dfc39a" d="M195 267Q197 295 163 296L239 296Q205 296 205 267Z"/>
    </svg>`;
}
const illustration = tree();
const arrow = '<svg width="21" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M3 12H21M14 5l7 7-7 7"/></svg>';
export const backGuard = `<script>addEventListener('pageshow',event=>{if(event.persisted)location.reload()})</script>`;

function screen(title, content) {
  return `<!doctype html><html lang="en"><head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <link rel="icon" href="data:,"><title>${title} · Family Archive</title>
  <style>
  *{box-sizing:border-box}body{margin:0;min-height:100vh;min-height:100svh;display:grid;place-items:center;
    background:#f1eee5;color:#203f35;font:15px/1.5 system-ui,sans-serif;padding:40px 20px}
  main{width:min(940px,100%);display:grid;grid-template-columns:45% 55%;background:#fffef9;border-radius:20px;
    overflow:hidden;box-shadow:0 24px 68px #382f1712,0 3px 8px #2539280b;border:1px solid #263f3312}
  aside{background:radial-gradient(ellipse at 52% 41%,#305848,#193d33 80%);color:#fffaec;display:flex;
    align-items:center;justify-content:center;flex-direction:column;min-height:558px;padding:30px;text-align:center}
  .art{display:block;width:95%;max-width:340px;margin-bottom:16px}
  .brand,h1{font:normal 48px/1.09 Georgia,'Times New Roman',serif;letter-spacing:-1.7px;margin:0}
  .brand{font-size:clamp(32px,3.8vw,44px)}.brand em{font-weight:normal;color:#efd7ac}
  .tag{color:#b9cbc1;font-size:13px;margin:12px 0 0}
  section{align-self:center;width:100%;padding:56px clamp(36px,6vw,76px)}
  .kicker{display:flex;align-items:center;gap:11px;font-weight:650;text-transform:uppercase;font-size:10px;letter-spacing:.18em;color:#91623f;margin-bottom:16px}
  .kicker:before{content:"";width:25px;height:1px;background:currentColor}
  p{color:#64706a;margin:12px 0 28px;line-height:1.6}
  label{display:block;font-weight:580;font-size:14px;margin:19px 0 7px}
  input{display:block;width:100%;background:#fffefa;border:1px solid #cdd3c9;font:16px system-ui;color:inherit;border-radius:9px;height:50px;padding:0 14px}
  input::placeholder{color:#87918c;font-size:15px}
  :focus-visible{outline:3px solid #c59360;outline-offset:3px}input:focus{outline:3px solid #dce9de;outline-offset:0;border-color:#426a56}
  .pw{position:relative}#password{padding-right:52px}
  button,a{cursor:pointer;color:inherit;font:inherit}
  button{border:none;background:none;padding:0}
  #show{position:absolute;right:1px;top:1px;height:48px;width:48px;display:grid;place-items:center;color:#4f655c;border-radius:9px}
  #show[aria-pressed=true] svg{opacity:.55}
  .primary{margin-top:28px;display:flex;width:100%;align-items:center;justify-content:center;gap:14px;
    border-radius:9px;padding:15px;background:#214b3c;color:white;text-decoration:none;font-size:15px;font-weight:580;transition:background .15s}
  .primary:hover{background:#32634f}
  .error{font-size:14px;color:#933b25;margin:16px 0 0}
  h1 em{display:block;font-weight:normal;color:#906040;font-size:.9em;margin-top:6px;text-wrap:balance}
  .jump{display:flex;justify-content:center;gap:26px;font-size:14px;margin-top:20px}
  a{text-underline-offset:4px}.out{margin:35px 0 0;text-align:center;font-size:14px;color:#55665d}.out button:hover{text-decoration:underline}
  @media(max-width:720px){
    body{padding:18px 14px}main{grid-template-columns:1fr;max-width:455px;border-radius:16px}
    aside{min-height:0;flex-direction:row;gap:10px;padding:20px 8px}.art{margin:0;width:74px}.brand{font-size:31px;letter-spacing:-1px}
    .tag{display:none}section{padding:34px clamp(21px,6vw,42px) 38px}h1{font-size:39px}.kicker{margin-bottom:11px}p{margin:10px 0 20px}
  }
  @media(max-width:360px){.brand{font-size:26px}.art{width:58px}.jump{gap:14px}}
  </style></head><body><main>
    <aside>${illustration}<div><div class="brand">Family <em>Archive</em></div>
    <div class="tag">Our family tree, stories and records</div></div></aside>
    <section>${content}</section>
  </main>${backGuard}</body></html>`;
}

export function signIn(message = '') {
  return screen('Sign in', `
    <div class="kicker">Private collection</div>
    <h1>Sign in</h1><p>Enter your details to open the family archive.</p>
    <form action="/login" method="post">
      <label for="username">Username</label>
      <input id="username" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="Your first name" required>
      <label for="password">Password</label>
      <div class="pw"><input id="password" type="password" name="password" placeholder="Your password" autocomplete="current-password" required>
        <button id="show" type="button" aria-label="Show password" aria-pressed="false">
          <svg width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6" fill="none" aria-hidden="true">
          <path d="M2 12Q12-3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3.1"/></svg>
        </button>
      </div>
      ${message ? '<p class="error" role="alert">' + message + '</p>' : ''}
      <button class="primary" type="submit">Sign in ${arrow}</button>
    </form>
    <script>
      const show = document.querySelector('#show'), field = document.querySelector('#password');
      show.onclick = () => {
        const visible = field.type === 'password';
        field.type = visible ? 'text' : 'password';
        show.setAttribute('aria-pressed', String(visible));
        show.setAttribute('aria-label', visible ? 'Hide password' : 'Show password');
      };
    </script>`);
}

export function welcome(name) {
  const safeName = name.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  return screen('Welcome', `
    <div class="kicker">Family archive</div>
    <h1>Welcome, <em>${safeName}</em></h1>
    <p>Follow a branch of the family tree or explore the stories and records behind the names.</p>
    <a class="primary" href="/">Open family tree ${arrow}</a>
    <div class="jump"><a href="/#stories">Read stories</a><a href="/#records">Browse records</a></div>
    <form class="out" method="post" action="/logout"><button>Sign out</button></form>`);
}
