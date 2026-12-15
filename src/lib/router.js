// Roteador com pilha interna + suporte ao botão Voltar do Android
const stack = [];
const backHandlers = [];
let skipPush = false;
let lastExitAttempt = 0;

export const currentHash = () => location.hash.replace(/^#\/?/, '') || 'home';

export const parseRoute = () => {
  const h = currentHash();
  const [name, qs] = h.split('?');
  return { name: name || 'home', params: Object.fromEntries(new URLSearchParams(qs || '')) };
};

export function recordRoute(hash = currentHash()) {
  if (skipPush) {
    skipPush = false;
    return;
  }
  if (stack[stack.length - 1] !== hash) {
    stack.push(hash);
    if (stack.length > 40) stack.shift();
  }
}

export const navigate = (name, params) => {
  const qs = params ? `?${new URLSearchParams(params)}` : '';
  const target = `${name}${qs}`;
  if (currentHash() === target) return;
  location.hash = `/${target}`;
};

export function goBack(fallback = 'home') {
  if (stack.length > 1) {
    stack.pop();
    const prev = stack[stack.length - 1];
    skipPush = true;
    location.hash = `/${prev}`;
    return true;
  }
  const { name } = parseRoute();
  if (name !== fallback) {
    skipPush = true;
    stack.length = 0;
    stack.push(fallback);
    location.hash = `/${fallback}`;
    return true;
  }
  return false;
}

/** Registra um handler de voltar (ex.: fechar modal/sheet aberto). Retorna função para remover. */
export function registerBackHandler(fn) {
  backHandlers.push(fn);
  return () => {
    const i = backHandlers.lastIndexOf(fn);
    if (i >= 0) backHandlers.splice(i, 1);
  };
}

/**
 * Chamado pelo botão/gesto Voltar do sistema Android (via MainActivity.java).
 * Retorna true se o app tratou o voltar; false permite minimizar/sair do app.
 */
export function installHardwareBack(onExitHint) {
  recordRoute();
  window.__gymcatsBack = () => {
    // 1) Fecha o modal/sheet mais recente aberto
    if (backHandlers.length > 0) {
      const fn = backHandlers[backHandlers.length - 1];
      fn?.();
      return true;
    }
    // 2) Volta na pilha de abas/telas anteriores
    if (goBack('home')) return true;
    // 3) Já na tela inicial: exige 2 toques em 2s para sair
    const now = Date.now();
    if (now - lastExitAttempt < 2000) return false;
    lastExitAttempt = now;
    onExitHint?.();
    return true;
  };
  return () => { delete window.__gymcatsBack; };
}
