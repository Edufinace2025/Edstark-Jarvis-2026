
import React, { useEffect, useRef } from 'react';

const GlobeBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId: number;
    let rotation = 0;

    const landmasses = [
      [[-160, 70], [-100, 80], [-60, 70], [-60, 40], [-90, 30], [-110, 15], [-120, 40]],
      [[-80, 15], [-40, 0], [-40, -40], [-70, -60], [-85, -20]],
      [[-20, 35], [30, 35], [50, 10], [45, -30], [20, -40], [-10, -10], [-25, 10]],
      [[-10, 40], [40, 80], [170, 70], [140, 10], [100, 5], [80, 20], [40, 30], [10, 35]],
      [[110, -10], [150, -15], [150, -40], [115, -45]],
      [[-50, 85], [-20, 80], [-40, 65]],
      [[-180, -70], [180, -70], [180, -90], [-180, -90]]
    ];

    const stars = Array.from({ length: 800 }, () => ({
      x: Math.random(),
      y: Math.random(),
      size: Math.random() * 2.2,
      opacity: Math.random()
    }));

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    window.addEventListener('resize', resize);
    resize();

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      rotation += 0.0018;

      const centerX = canvas.width / 2;
      const centerY = canvas.height / 2;
      const globeRadius = Math.min(canvas.width, canvas.height) * 0.45;
      
      // Pulse emission based on rotation
      const neonPulse = 0.5 + Math.sin(rotation * 2.5) * 0.5;

      // 1. STARFIELD (Deep Space)
      ctx.fillStyle = '#000108';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      stars.forEach(star => {
        ctx.fillStyle = `rgba(255, 255, 255, ${star.opacity * (0.6 + Math.sin(Date.now() * 0.001 + star.x * 500) * 0.4)})`;
        ctx.beginPath();
        ctx.arc(star.x * canvas.width, star.y * canvas.height, star.size, 0, Math.PI * 2);
        ctx.fill();
      });

      // 2. GALAXY NEBULAS (Cinematic richness)
      const nebulas = [
        { x: 0.1, y: 0.2, color: 'rgba(150, 0, 255, 0.15)', r: 1000 },
        { x: 0.9, y: 0.8, color: 'rgba(0, 100, 255, 0.12)', r: 1200 },
        { x: 0.5, y: 0.6, color: 'rgba(255, 0, 150, 0.08)', r: 1400 }
      ];

      ctx.globalCompositeOperation = 'screen';
      nebulas.forEach(neb => {
        const grad = ctx.createRadialGradient(neb.x * canvas.width, neb.y * canvas.height, 0, neb.x * canvas.width, neb.y * canvas.height, neb.r);
        grad.addColorStop(0, neb.color);
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      });
      ctx.globalCompositeOperation = 'source-over';

      // 3. BRIGHTENED ATMOSPHERE (Neon Emission)
      const atmosGrad = ctx.createRadialGradient(centerX, centerY, globeRadius * 0.8, centerX, centerY, globeRadius * 1.5);
      atmosGrad.addColorStop(0, `rgba(0, 200, 255, ${0.45 + neonPulse * 0.2})`);
      atmosGrad.addColorStop(0.6, 'rgba(0, 80, 255, 0.2)');
      atmosGrad.addColorStop(1, 'transparent');
      ctx.fillStyle = atmosGrad;
      ctx.beginPath();
      ctx.arc(centerX, centerY, globeRadius * 1.5, 0, Math.PI * 2);
      ctx.fill();

      // 4. VIBRANT OCEAN (NASA Style)
      const oceanGrad = ctx.createRadialGradient(centerX - globeRadius * 0.5, centerY - globeRadius * 0.5, 0, centerX, centerY, globeRadius);
      oceanGrad.addColorStop(0, '#0044ff'); // Highly bright blue core
      oceanGrad.addColorStop(0.7, '#001a4d');
      oceanGrad.addColorStop(1, '#000000');
      ctx.fillStyle = oceanGrad;
      ctx.beginPath();
      ctx.arc(centerX, centerY, globeRadius, 0, Math.PI * 2);
      ctx.fill();

      // 5. CONTINENTS & NEON LIGHT EMISSION
      landmasses.forEach(continent => {
        ctx.beginPath();
        let first = true;
        continent.forEach((point) => {
          const lon = (point[0] * (Math.PI / 180)) + rotation;
          const lat = point[1] * (Math.PI / 180);
          const z = Math.cos(lat) * Math.cos(lon);
          const x = centerX + globeRadius * Math.cos(lat) * Math.sin(lon);
          const y = centerY - globeRadius * Math.sin(lat);
          
          if (z > 0) {
            if (first) {
              ctx.moveTo(x, y);
              first = false;
            } else {
              ctx.lineTo(x, y);
            }
          }
        });
        
        if (!first) {
          ctx.closePath();
          ctx.fillStyle = `rgba(60, 220, 120, ${0.6 + neonPulse * 0.25})`;
          ctx.fill();
          
          // Neon outline pulsing
          ctx.strokeStyle = `rgba(0, 255, 255, ${0.1 + neonPulse * 0.4})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      });

      // 6. VOLUMETRIC GLOWING CLOUDS
      const cloudRotation = rotation * 1.35;
      ctx.globalAlpha = 0.6;
      for (let i = 0; i < 10; i++) {
        const cloudLon = cloudRotation + (i * Math.PI / 5);
        const cloudLat = Math.sin(i * 4) * 0.5;
        const cloudX = centerX + Math.cos(cloudLat) * Math.sin(cloudLon) * globeRadius * 0.95;
        const cloudY = centerY - Math.sin(cloudLat) * globeRadius;
        const z = Math.cos(cloudLat) * Math.cos(cloudLon);

        if (z > 0) {
          const cloudGrad = ctx.createRadialGradient(cloudX, cloudY, 0, cloudX, cloudY, globeRadius * 0.65);
          cloudGrad.addColorStop(0, `rgba(255, 255, 255, ${0.5 + neonPulse * 0.4})`);
          cloudGrad.addColorStop(1, 'transparent');
          ctx.fillStyle = cloudGrad;
          ctx.beginPath();
          ctx.arc(cloudX, cloudY, globeRadius * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1.0;

      // 7. NEON LIGHT EMISSIONS (Radial beams from Earth)
      if (neonPulse > 0.6) {
        ctx.save();
        ctx.translate(centerX, centerY);
        ctx.rotate(rotation * 5);
        for (let i = 0; i < 4; i++) {
          const angle = (i * Math.PI * 2) / 4;
          const beamGrad = ctx.createLinearGradient(0, 0, Math.cos(angle) * globeRadius * 1.8, Math.sin(angle) * globeRadius * 1.8);
          beamGrad.addColorStop(0, `rgba(0, 255, 255, ${0.12 * neonPulse})`);
          beamGrad.addColorStop(1, 'transparent');
          ctx.fillStyle = beamGrad;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, globeRadius * 2, angle - 0.08, angle + 0.08);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // 8. EARTH SHADOW (Cinematic Depth)
      const shadowGrad = ctx.createRadialGradient(centerX + globeRadius * 0.7, centerY + globeRadius * 0.7, globeRadius * 0.5, centerX + globeRadius * 0.7, centerY + globeRadius * 0.7, globeRadius * 1.7);
      shadowGrad.addColorStop(0, 'transparent');
      shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0.99)');
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.arc(centerX, centerY, globeRadius + 3, 0, Math.PI * 2);
      ctx.fill();

      animationId = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(animationId);
    };
  }, []);

  return <canvas ref={canvasRef} className="fixed inset-0 pointer-events-none z-[-2]" />;
};

export default GlobeBackground;
