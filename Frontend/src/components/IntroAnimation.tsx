import { useEffect, useState } from 'react';
import acmLogo from '@/assets/acm-logo.png';

interface IntroAnimationProps {
  onComplete: () => void;
}

const IntroAnimation = ({ onComplete }: IntroAnimationProps) => {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase(1), 100),
      setTimeout(() => setPhase(2), 1000),
      setTimeout(() => setPhase(3), 3000),
      setTimeout(() => setPhase(4), 5000),
      setTimeout(() => onComplete(), 6000),
    ];

    return () => timers.forEach(clearTimeout);
  }, [onComplete]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background">
      <div
        className={`transition-all duration-1000 ${
          phase >= 1 ? 'opacity-100 scale-100' : 'opacity-0 scale-75'
        } ${phase >= 4 ? 'scale-110 opacity-0' : ''}`}
      >
        <img
          src={acmLogo}
          alt="ACM KARE Logo"
          className="w-48 h-48 md:w-64 md:h-64 animate-pulse-glow"
        />
      </div>

      <div
        className={`mt-8 text-center transition-all duration-700 ${
          phase >= 2 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
        } ${phase >= 4 ? 'opacity-0' : ''}`}
      >
        <h1 className="text-3xl md:text-5xl font-bold glow-text mb-2">
          ACM KARE Presents
        </h1>
        <h2 className="text-5xl md:text-7xl font-bold text-primary mt-4">
          HACKARE-3.0
        </h2>
      </div>

      <div
        className={`mt-8 w-64 h-1 bg-primary transition-all duration-2000 ${
          phase >= 3 ? 'animate-glow-line' : 'w-0'
        }`}
      />
    </div>
  );
};

export default IntroAnimation;
