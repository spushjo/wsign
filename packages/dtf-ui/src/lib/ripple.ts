import type { PointerEvent } from 'react';
import './ripple.css';

/** onPointerDown handler: a circle spreads from the pointer, or from the centre, and is removed when it ends. */
export const ripple = (from: 'pointer' | 'center' = 'pointer') => (e: PointerEvent<HTMLElement>) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  const box = e.currentTarget.getBoundingClientRect();
  const x = from === 'center' ? box.width / 2 : e.clientX - box.left;
  const y = from === 'center' ? box.height / 2 : e.clientY - box.top;
  const size = 2 * Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y));
  const circle = document.createElement('span');
  circle.className = 'dtf-ripple__circle';
  circle.style.cssText = `width:${size}px;height:${size}px;left:${x}px;top:${y}px`;
  circle.addEventListener('animationend', () => circle.remove());
  e.currentTarget.append(circle);
};
