import { useCallback } from 'react';

const SOUNDS = {
  CLICK: 'https://assets.mixkit.co/active_storage/sfx/2568/2568-preview.mp3',
  CORRECT: 'https://assets.mixkit.co/active_storage/sfx/1435/1435-preview.mp3',
  WRONG: 'https://assets.mixkit.co/active_storage/sfx/951/951-preview.mp3',
  MATCH_START: 'https://assets.mixkit.co/active_storage/sfx/2019/2019-preview.mp3',
  VICTORY: 'https://assets.mixkit.co/active_storage/sfx/1433/1433-preview.mp3',
  COUNTDOWN: 'https://assets.mixkit.co/active_storage/sfx/2571/2571-preview.mp3',
};

export const useSound = () => {
  const playSound = useCallback((soundName: keyof typeof SOUNDS) => {
    const audio = new Audio(SOUNDS[soundName]);
    audio.volume = 0.5;
    audio.play().catch(() => {});
  }, []);

  return { playSound };
};
