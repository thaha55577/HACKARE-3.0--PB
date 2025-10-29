import { useState, useEffect } from 'react';
import NeuralNetworkBackground from '@/components/NeuralNetworkBackground';
import IntroAnimation from '@/components/IntroAnimation';
import LoginPage from '@/components/LoginPage';

const Login = () => {
  const [showIntro, setShowIntro] = useState(true);

  useEffect(() => {
    const hasSeenIntro = sessionStorage.getItem('hasSeenIntro');
    if (hasSeenIntro) {
      setShowIntro(false);
    }
  }, []);

  const handleIntroComplete = () => {
    sessionStorage.setItem('hasSeenIntro', 'true');
    setShowIntro(false);
  };

  return (
    <>
      <NeuralNetworkBackground />
      {showIntro ? (
        <IntroAnimation onComplete={handleIntroComplete} />
      ) : (
        <LoginPage />
      )}
    </>
  );
};

export default Login;
