import {useEffect, useRef} from 'react';

// Draw at sprite resolution so the artwork stays crisp at any display scale.
export function WelcomeLandscape() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    let seed = 87;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    function block(color: string, x: number, y: number, w = 1, h = 1) {
      if (!ctx) return;
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), h);
    }
    const sky = ['#343660','#514881','#755b94','#a36d9a','#dd8191','#ff9a83','#ffc487'];
    sky.forEach((color, i) => block(color, 0, i * 6, 320, 6));
    for (let i = 0; i < 90; i++) {
      const band = 1 + Math.floor(random() * 6);
      block(sky[band], random() * 320, band * 6 - random() * 2, 2 + random() * 18);
    }
    for (let i = 0; i < 38; i++) block('#ffdfbb', random() * 320, random() * 14);
    for (let y = -10; y <= 10; y++) {
      const radius = Math.round(Math.sqrt(109 - y * y));
      block('#fff2b6', 210 - radius, 29 + y, radius * 2);
    }
    block('#ffbb8c', 193, 32, 24);
    block('#ffb085', 206, 35, 28);
    block('#545182', 0, 42, 320, 24);
    for (let i = 0; i < 270; i++) {
      const y = random() * 21;
      const x = random() * 320;
      block(Math.abs(x - 210) < 9 + y ? '#ffb88a' : y < 8 ? '#bd7b99' : '#73649a',
        x, 42 + y, 1 + random() * 9);
    }
    function pine(x: number, base: number, height: number, color: string) {
      block(color, x, base - height, 1, height);
      for (let i = 2; i < height - 2; i++) {
        const w = Math.floor(i * (0.11 + random() * 0.12));
        block(color, x - w, base - height + i, 2 * w + 1);
      }
    }
    const trees: [number, number, number, string][] = [];
    for (let x = 0; x < 320; x++) {
      const d = Math.abs(x - 210);
      const ridge = Math.abs(14 * Math.sin(x / 21) + 4 * Math.sin(x / 5));
      block('#765483', x, 42 - (ridge + 7) * Math.min(1, d / 60) - random(), 1, 1);
      const top = Math.round(42 - (ridge + 7) * Math.min(1, d / 60));
      block('#765483', x, top, 1, 42 - top);
      const bank = Math.round(43 - Math.min(1, d / 100) * (13 + 6 * Math.sin(x / 13)));
      if (bank < 42) block('#373862', x, bank, 1, 43 - bank);
      if (d > 52) {
        const shore = Math.round(48 - (d - 52) / 10 + Math.sin(x / 12) * 2);
        block('#202947', x, shore, 1, 48 - shore);
        if (x % 2 === 0) trees.push([x, shore + 1, Math.floor(random() * 8 + 4), '#202947']);
      }
      if (x < 124 || x > 268) {
        const edge = Math.min(x, 320 - x);
        const base = Math.round(49 + edge / (x > 268 ? 3.3 : 7) + Math.sin(x / 9) * 2);
        block('#10192d', x, base, 1, 64 - base);
        if (x % 6 === 0) trees.push([x, base + 3, Math.floor((9 + random() * 40) * (1 - edge / (x > 268 ? 56 : 135))), '#10192d']);
      }
    }
    trees.sort((a, b) => a[1] - b[1]).forEach(tree => pine(...tree));
  }, []);
  return <canvas aria-hidden="true" ref={canvas} width={320} height={64} />;
}
