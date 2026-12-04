import rosacea from '../assets/svg/rosacea.svg?raw';
import wordmark from '../assets/svg/wordmark.svg?raw';
import wordmarkLine from '../assets/svg/wordmark-line.svg?raw';
import logoH from '../assets/svg/logo-h.svg?raw';
import wordmarkStack from '../assets/svg/wordmark-stack.svg?raw';

const MAP = { rosacea, wordmark, 'wordmark-line': wordmarkLine, 'wordmark-stack': wordmarkStack, 'logo-h': logoH };

export function initSvgs(root = document) {
  root.querySelectorAll('[data-svg]').forEach((el) => {
    const svg = MAP[el.dataset.svg];
    if (!svg) return;
    el.innerHTML = svg;
    const s = el.querySelector('svg');
    if (s) {
      s.setAttribute('aria-hidden', 'true');
      s.setAttribute('focusable', 'false');
    }
  });
}
