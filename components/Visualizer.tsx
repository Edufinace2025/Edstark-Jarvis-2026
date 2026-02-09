
import React, { useEffect, useRef } from 'react';

interface VisualizerProps {
  analyser: AnalyserNode | null;
  isActive: boolean;
  color?: string;
}

const Visualizer: React.FC<VisualizerProps> = ({ analyser, isActive }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvasRef.current || !analyser) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    let animationId: number;
    let rotation = 0;
    let pulseAngle = 0;

    const draw = () => {
      animationId = requestAnimationFrame(draw);
      analyser.getByteFrequencyData(dataArray);

      // Fundo sempre limpo, o fundo preto vem do App (background-color: #000)
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      const centerX = canvas.width / 2;
      const centerY = canvas.height / 2;
      const radius = Math.min(centerX, centerY) * 0.5; 

      rotation += 0.0015 * (isActive ? 4.5 : 1.2);
      pulseAngle += 0.1;

      const ironManRed = '#ff0000';
      const neonBlue = '#00f2ff';
      const brightNeon = '#00ffff';
      const pureBlack = '#000000';

      // --- 1. BLOOM CIRCULAR POTENTE (SOMENTE DENTRO DO CANVAS) ---
      if (isActive) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const ambientBloom = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius * 3.8);
        ambientBloom.addColorStop(0, `${ironManRed}33`); // Brilho vermelho na fala
        ambientBloom.addColorStop(0.3, `${brightNeon}22`);
        ambientBloom.addColorStop(0.6, `${neonBlue}11`);
        ambientBloom.addColorStop(1, 'transparent');
        ctx.fillStyle = ambientBloom;
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius * 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // --- 2. CÍRCULO EXTERNO (NEON AZUL) ---
      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate(-rotation * 0.15);
      
      const dashes = 4;
      for (let i = 0; i < dashes; i++) {
        const start = (i * Math.PI * 2) / dashes;
        ctx.beginPath();
        ctx.arc(0, 0, radius + 110, start, start + Math.PI / 10);
        ctx.strokeStyle = neonBlue;
        ctx.lineWidth = 14; 
        ctx.shadowBlur = 60 * (isActive ? 2.5 : 0.8);
        ctx.shadowColor = neonBlue;
        ctx.stroke();
      }
      ctx.restore();

      // --- 3. ARCOS DO REATOR (NEON VERMELHO FORTE) ---
      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate(rotation);
      
      const segments = 12;
      const segmentGap = (Math.PI * 2) / segments;
      for (let i = 0; i < segments; i++) {
        const startAngle = i * segmentGap;
        const endAngle = i * segmentGap + segmentGap * 0.85;
        
        // Base preta absoluta (Fundo do reator)
        ctx.beginPath();
        ctx.arc(0, 0, radius + 50, startAngle, endAngle);
        ctx.strokeStyle = pureBlack;
        ctx.lineWidth = 48;
        ctx.stroke();

        // Arco Vermelho Neon (Intensificado se ativo)
        ctx.beginPath();
        ctx.arc(0, 0, radius + 50, startAngle, endAngle);
        ctx.strokeStyle = ironManRed;
        ctx.lineWidth = 36;
        ctx.shadowBlur = isActive ? 80 : 30;
        ctx.shadowColor = ironManRed;
        ctx.stroke();

        // Brilho Metálico Glossy
        ctx.beginPath();
        ctx.arc(0, 0, radius + 62, startAngle + 0.05, endAngle - 0.05);
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 6;
        ctx.stroke();
      }
      ctx.restore();

      // --- 4. FILAMENTOS DE ÁUDIO (NEON AZUL/VERMELHO) ---
      const beamCount = 100;
      const angleStep = (Math.PI * 2) / beamCount;
      for (let i = 0; i < beamCount; i++) {
        const value = dataArray[i % (bufferLength / 2)];
        const barHeight = (value / 255) * (isActive ? 220 : 35);
        
        const angle = i * angleStep;
        const xStart = centerX + Math.cos(angle) * (radius - 30);
        const yStart = centerY + Math.sin(angle) * (radius - 30);
        const xEnd = centerX + Math.cos(angle) * (radius + barHeight);
        const yEnd = centerY + Math.sin(angle) * (radius + barHeight);

        ctx.shadowBlur = isActive ? 70 : 15;
        ctx.shadowColor = i % 2 === 0 ? brightNeon : ironManRed;
        ctx.beginPath();
        ctx.moveTo(xStart, yStart);
        ctx.lineTo(xEnd, yEnd);
        ctx.strokeStyle = isActive ? (i % 2 === 0 ? '#fff' : ironManRed) : `${neonBlue}AA`;
        ctx.lineWidth = isActive ? 12 : 5; 
        ctx.stroke();
      }
      ctx.shadowBlur = 0;

      // --- 5. O CORAÇÃO (FUNDO PRETO ABSOLUTO) ---
      const corePulse = 1 + Math.sin(pulseAngle) * (isActive ? 0.5 : 0.15);
      const coreRadius = radius * 0.65 * corePulse;

      // FUNDO PRETO DO NÚCLEO
      ctx.beginPath();
      ctx.arc(centerX, centerY, coreRadius, 0, Math.PI * 2);
      ctx.fillStyle = pureBlack;
      ctx.fill();

      // Bordas do Núcleo Neon
      for (let j = 0; j < 6; j++) {
        const glowRad = coreRadius * (1 + j * 0.6);
        const coreGrad = ctx.createRadialGradient(centerX, centerY, coreRadius * 0.7, centerX, centerY, glowRad);
        coreGrad.addColorStop(0, 'transparent');
        coreGrad.addColorStop(0.5, isActive ? ironManRed : neonBlue);
        coreGrad.addColorStop(1, 'transparent');
        ctx.globalAlpha = isActive ? 1.0 / (j + 1) : 0.4 / (j + 1);
        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.arc(centerX, centerY, glowRad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1.0;

      // Centelha de Consciência (Branca/Vermelha no centro)
      ctx.shadowBlur = 200 * (isActive ? 3.0 : 1.5);
      ctx.shadowColor = isActive ? ironManRed : brightNeon;
      ctx.beginPath();
      ctx.arc(centerX, centerY, coreRadius * 0.35, 0, Math.PI * 2);
      ctx.fillStyle = isActive ? '#fff' : neonBlue;
      ctx.fill();
      ctx.shadowBlur = 0;
    };

    draw();

    return () => cancelAnimationFrame(animationId);
  }, [analyser, isActive]);

  return (
    <div className="relative flex items-center justify-center w-full h-full bg-transparent overflow-visible">
        <canvas 
          ref={canvasRef} 
          width={1600} 
          height={1600} 
          className="w-auto h-full max-h-full aspect-square transition-all duration-1000 transform scale-110"
        />
    </div>
  );
};

export default Visualizer;
