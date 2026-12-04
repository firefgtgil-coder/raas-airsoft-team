'use client';

import { useEffect, useRef } from 'react';

export type CardData = {
  displayName: string;
  memberNumber: string;
  className: string;
  validUntil: string;
  level: number;
  levelTitle: string;
  xp: number;
};

/** Desenha a carteirinha num canvas e permite baixar em PNG ou imprimir. */
export default function CardGenerator({ data }: { data: CardData }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const logoRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const img = new Image();
    img.src = '/logo.png';
    img.onload = () => {
      logoRef.current = img;
      draw();
    };
    draw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  function draw() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = 900;
    const H = 560;
    canvas.width = W;
    canvas.height = H;

    // fundo
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#c1121f';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, W - 10, H - 10);
    ctx.strokeStyle = '#2c2c2c';
    ctx.lineWidth = 2;
    ctx.strokeRect(22, 22, W - 44, H - 44);

    // faixa multicam (cantos)
    ctx.fillStyle = '#b7a77a';
    ctx.fillRect(22, 22, 14, H - 44);

    // logo
    if (logoRef.current) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(150, 150, 95, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(logoRef.current, 55, 55, 190, 190);
      ctx.restore();
      ctx.strokeStyle = '#b7a77a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(150, 150, 95, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = '#f2f2f2';
    ctx.textAlign = 'left';
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.fillText('RAAS AIRSOFT TEAM', 280, 105);
    ctx.fillStyle = '#b7a77a';
    ctx.font = '600 24px system-ui, sans-serif';
    ctx.fillText('CARTEIRINHA DE OPERADOR', 280, 145);

    ctx.fillStyle = '#f2f2f2';
    ctx.font = '800 52px system-ui, sans-serif';
    ctx.fillText(data.displayName.toUpperCase(), 60, 330);

    ctx.font = '600 26px system-ui, sans-serif';
    ctx.fillStyle = '#a8a8a8';
    ctx.fillText('Nº DE MEMBRO', 60, 390);
    ctx.fillText('CLASSE', 330, 390);
    ctx.fillText('NÍVEL', 560, 390);
    ctx.fillText('VALIDADE', 700, 390);

    ctx.fillStyle = '#f2f2f2';
    ctx.font = '800 34px system-ui, sans-serif';
    ctx.fillText(data.memberNumber || '—', 60, 435);
    ctx.fillText(data.className, 330, 435);
    ctx.fillText(`Nv. ${data.level} · ${data.levelTitle}`, 560, 435);
    ctx.fillText(data.validUntil || '—', 700, 435);

    ctx.fillStyle = '#a8a8a8';
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillText(`${data.xp} XP acumulado`, 60, 505);
    ctx.fillStyle = '#c1121f';
    ctx.fillRect(60, 520, 180, 8);
  }

  function download() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.download = `carteirinha-raas-${data.memberNumber || 'operador'}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
  }

  return (
    <div className="idcard-wrap">
      <canvas ref={canvasRef} className="idcard-canvas" />
      <div style={{ display: 'flex', gap: 10 }} className="no-print">
        <button className="btn" type="button" onClick={download}>Baixar carteirinha (PNG)</button>
        <button className="btn btn-secondary" type="button" onClick={() => window.print()}>Imprimir</button>
      </div>
    </div>
  );
}
