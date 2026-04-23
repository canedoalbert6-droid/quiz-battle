import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuthStore } from '../store/useAuthStore';
import { useGameStore, MatchState } from '../store/useGameStore';
import { getSocket } from '../services/socket';
import { useSound } from '../hooks/useSound';
import { Trophy, User, Timer } from 'lucide-react';
import confetti from 'canvas-confetti';
import AnimatedCounter from '../components/AnimatedCounter';

const Match: React.FC = () => {
  const token = useAuthStore(state => state.token);
  const currentUser = useAuthStore(state => state.user);
  const { roomId, opponent, state, question, results, correctAnswer, countdown, setState, setCountdown, resetGame, streak } = useGameStore();
  const navigate = useNavigate();
  const { playSound } = useSound();
  
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [showFlash, setShowFlash] = useState(false);
  const [timeLeft, setTimeLeft] = useState(15);
  const [maxTime, setMaxTime] = useState(15);
  const [taunt, setTaunt] = useState<string | null>(null);
  const [availableCategories, setAvailableCategories] = useState<string[]>([]);
  const [hasVoted, setAvailableVoted] = useState(false);
  const [usedPowerups, setUsedPowerups] = useState<string[]>([]);
  const [hiddenOptions, setHiddenOptions] = useState<number[]>([]);
  const [isBlurred, setIsBlurred] = useState(false);
  const [isShaking, setIsShaking] = useState(false);

  const startTime = useRef<number>(0);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!token || !roomId) {
      navigate('/dashboard');
      return;
    }

    const socket = getSocket(token);

    const onMatchFound = (data: any) => {
      setAvailableCategories(data.categories || []);
    };

    const onReceiveTaunt = (data: any) => {
      setTaunt(data.emoji);
      setTimeout(() => setTaunt(null), 3000);
    };

    const onSabotaged = (data: any) => {
      if (data.type === 'blur') {
        setIsBlurred(true);
        setIsShaking(true);
        playSound('WRONG');
        setTimeout(() => { setIsBlurred(false); setIsShaking(false); }, 5000);
      }
    };

    const onFiftyFifty = (data: { indices: number[] }) => {
      setHiddenOptions(data.indices);
    };

    const onStateChange = (data: any) => {
      setState(data.state, data, currentUser?.id);
      
      if (data.state === MatchState.MATCH_START) {
        playSound('MATCH_START');
      }
      
      if (data.state === MatchState.ROUND || data.state === MatchState.SUDDEN_DEATH) {
        setSelectedAnswer(null);
        setHiddenOptions([]);
        setIsBlurred(false);
        const serverTime = data.timeLeft || (data.state === MatchState.SUDDEN_DEATH ? 10 : 15);
        setTimeLeft(serverTime);
        setMaxTime(serverTime);
        startTime.current = Date.now();
        if (timerRef.current) clearInterval(timerRef.current);
        timerRef.current = window.setInterval(() => {
          setTimeLeft(prev => Math.max(0, prev - 1));
        }, 1000);
      } else if (data.state === MatchState.RESULT) {
        if (timerRef.current) clearInterval(timerRef.current);
        const playerRes = data.results.find((r: any) => r.playerId === currentUser?.id);
        if (playerRes?.correct) {
          playSound('CORRECT');
          confetti({
            particleCount: 100,
            spread: 70,
            origin: { y: 0.6 },
            colors: ['#10b981', '#6366f1', '#f43f5e']
          });
        } else {
          playSound('WRONG');
          setIsShaking(true);
          setTimeout(() => setIsShaking(false), 500);
        }
      } else if (data.state === MatchState.GAME_OVER) {
        if (data.finalResults?.winnerId === currentUser?.id) {
          playSound('VICTORY');
          const duration = 5 * 1000;
          const animationEnd = Date.now() + duration;
          const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 0 };

          const randomInRange = (min: number, max: number) => Math.random() * (max - min) + min;

          const interval: any = setInterval(function() {
            const timeLeftVal = animationEnd - Date.now();
            if (timeLeftVal <= 0) return clearInterval(interval);
            const particleCount = 50 * (timeLeftVal / duration);
            confetti({ ...defaults, particleCount, origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 } });
            confetti({ ...defaults, particleCount, origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 } });
          }, 250);
        }
      }
    };

    const onCountdown = (count: number) => {
      setCountdown(count);
      if (count > 0) playSound('COUNTDOWN');
    };

    socket.on('match_found', onMatchFound);
    socket.on('receive_taunt', onReceiveTaunt);
    socket.on('sabotaged', onSabotaged);
    socket.on('fifty_fifty_indices', onFiftyFifty);
    socket.on('state_change', onStateChange);
    socket.on('countdown', onCountdown);

    return () => {
      socket.off('match_found', onMatchFound);
      socket.off('receive_taunt', onReceiveTaunt);
      socket.off('sabotaged', onSabotaged);
      socket.off('fifty_fifty_indices', onFiftyFifty);
      socket.off('state_change', onStateChange);
      socket.off('countdown', onCountdown);
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [token, roomId, navigate, setState, setCountdown, playSound, currentUser?.id]);

  const handleReady = () => {
    playSound('CLICK');
    getSocket(token!).emit('player_ready', roomId);
  };

  const handleVote = (category: string) => {
    if (hasVoted) return;
    playSound('CLICK');
    setAvailableVoted(true);
    getSocket(token!).emit('vote_category', { roomId, category });
  };

  const sendTaunt = (emoji: string) => {
    playSound('CLICK');
    getSocket(token!).emit('send_taunt', { roomId, emoji });
  };

  const usePowerup = (type: 'fiftyFifty' | 'doubleDown' | 'sabotage') => {
    if (usedPowerups.includes(type) || (state !== MatchState.ROUND && state !== MatchState.SUDDEN_DEATH) || !question) return;
    if (type === 'sabotage' && (streak ?? 0) < 3) return;

    playSound('CLICK');
    setUsedPowerups([...usedPowerups, type]);
    getSocket(token!).emit('use_powerup', { roomId, type });
  };

  const handleAnswer = (e: React.MouseEvent, answer: string) => {
    if (selectedAnswer || (state !== MatchState.ROUND && state !== MatchState.SUDDEN_DEATH)) return;
    
    setShowFlash(true);
    setTimeout(() => setShowFlash(false), 400);

    const btn = e.currentTarget as HTMLElement;
    const ripple = document.createElement('span');
    ripple.className = 'ripple';
    const rect = btn.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    ripple.style.width = ripple.style.height = `${size}px`;
    ripple.style.left = `${e.nativeEvent.offsetX - size/2}px`;
    ripple.style.top = `${e.nativeEvent.offsetY - size/2}px`;
    btn.appendChild(ripple);
    setTimeout(() => ripple.remove(), 600);

    const timeTaken = Date.now() - startTime.current;
    setSelectedAnswer(answer);
    getSocket(token!).emit('submit_answer', { roomId, answer, timeTaken });
  };

  const renderLobby = () => (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="lobby-view">
      <h2 style={{ color: 'var(--primary-bright)', textAlign: 'center' }}>VOTE FOR CATEGORY</h2>
      <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', margin: '30px 0', flexWrap: 'wrap' }}>
        {availableCategories.map((cat, i) => (
          <motion.button 
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: i * 0.1, type: "spring", bounce: 0.5 }}
            key={cat} 
            onClick={() => handleVote(cat)}
            disabled={hasVoted}
            className="quiz-option"
            style={{ padding: '15px 25px', borderRadius: '15px', border: '1px solid var(--glass-border)', background: 'rgba(255,255,255,0.05)', color: 'white', cursor: 'pointer', fontWeight: 700 }}
          >
            {cat}
          </motion.button>
        ))}
      </div>
      <div className="vs-container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', marginBottom: '40px' }}>
        <motion.div initial={{ x: -50, opacity: 0 }} animate={{ x: 0, opacity: 1 }} style={{ textAlign: 'center' }}>
          <div className="player-avatar" style={{ border: '4px solid var(--primary)' }}><User size={40} /></div>
          <p>{currentUser?.username}</p>
        </motion.div>
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", bounce: 0.7 }} className="vs-badge" style={{ fontSize: '2.5rem', fontWeight: 900, color: 'var(--secondary)', fontStyle: 'italic' }}>VS</motion.div>
        <motion.div initial={{ x: 50, opacity: 0 }} animate={{ x: 0, opacity: 1 }} style={{ textAlign: 'center' }}>
          <div className="player-avatar" style={{ border: '4px solid var(--secondary)' }}><User size={40} /></div>
          <p>{opponent}</p>
        </motion.div>
      </div>
      <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} onClick={handleReady} className="btn-action" style={{ width: '100%' }}>READY TO BATTLE</motion.button>
    </motion.div>
  );

  const renderRound = () => (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className={`round-view ${isShaking ? 'shake' : ''}`}>
      <div className="roadmap-container">
        {[...Array(10)].map((_, i) => (
          <div 
            key={i} 
            className={`roadmap-dot ${question?.round === i + 1 ? 'active current' : (question?.round > i + 1 ? 'completed' : '')}`} 
          />
        ))}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px', alignItems: 'center' }}>
        <span className="badge" style={{ background: state === MatchState.SUDDEN_DEATH ? 'var(--secondary)' : 'var(--primary)', padding: '6px 14px', borderRadius: '10px', fontSize: '0.8rem', fontWeight: 800 }}>
          {state === MatchState.SUDDEN_DEATH ? 'SUDDEN DEATH' : `ROUND ${question?.round}/10`}
        </span>
        <div className="match-controls" style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <motion.button 
            whileHover={{ y: -2 }}
            onClick={() => usePowerup('fiftyFifty')} 
            disabled={usedPowerups.includes('fiftyFifty') || !!selectedAnswer}
            style={{ background: usedPowerups.includes('fiftyFifty') ? 'rgba(255,255,255,0.1)' : 'var(--quaternary)', border: 'none', borderRadius: '10px', padding: '8px 14px', fontWeight: 800, color: '#000', cursor: 'pointer' }}
          >
            50/50
          </motion.button>
          <motion.button 
            whileHover={{ y: -2 }}
            onClick={() => usePowerup('doubleDown')} 
            disabled={usedPowerups.includes('doubleDown') || !!selectedAnswer}
            style={{ background: usedPowerups.includes('doubleDown') ? 'rgba(255,255,255,0.1)' : 'var(--secondary)', border: 'none', borderRadius: '10px', padding: '8px 14px', fontWeight: 800, color: '#000', cursor: 'pointer' }}
          >
            2X
          </motion.button>
          <motion.button 
            whileHover={{ y: -2 }}
            onClick={() => usePowerup('sabotage')} 
            disabled={usedPowerups.includes('sabotage') || !!selectedAnswer || ((streak ?? 0) < 3)}
            style={{ background: ((streak ?? 0) < 3 || usedPowerups.includes('sabotage')) ? 'rgba(255,255,255,0.1)' : 'var(--accent)', border: 'none', borderRadius: '10px', padding: '8px 14px', fontWeight: 800, color: '#000', cursor: 'pointer' }}
          >
            SABOTAGE
          </motion.button>
          <div className={`timer-display ${timeLeft <= 5 ? 'timer-danger' : ''}`} style={{ display: 'flex', alignItems: 'center', gap: '5px', marginLeft: '10px', minWidth: '60px', justifyContent: 'flex-end', fontSize: '1.2rem' }}>
            <Timer size={20} /> {timeLeft}s
          </div>
        </div>
      </div>
      
      <div className="timer-container" style={{ height: '8px' }}>
        <motion.div 
          className="timer-bar" 
          animate={{ 
            width: `${(timeLeft/maxTime) * 100}%`,
            backgroundColor: timeLeft <= 5 ? 'var(--secondary)' : 'var(--primary)'
          }} 
          transition={{ duration: 1, ease: "linear" }}
        />
      </div>

      <AnimatePresence mode="wait">
        <motion.h2 
          key={question?.id}
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          style={{ fontSize: '1.8rem', margin: '30px 0', textAlign: 'center', minHeight: '80px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        >
          {question?.text}
        </motion.h2>
      </AnimatePresence>
      
      <div className="quiz-grid" style={{ filter: isBlurred ? 'blur(12px) grayscale(0.8)' : 'none', transition: 'filter 0.4s cubic-bezier(0.4, 0, 0.2, 1)' }}>
        {question?.options.map((option: string, idx: number) => (
          <motion.button 
            key={idx}
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: idx * 0.1, type: "spring", bounce: 0.4 }}
            whileHover={!selectedAnswer ? { scale: 1.02, backgroundColor: 'rgba(255,255,255,0.08)' } : {}}
            whileTap={!selectedAnswer ? { scale: 0.98 } : {}}
            onClick={(e) => handleAnswer(e, option)}
            disabled={!!selectedAnswer || hiddenOptions.includes(idx)}
            className={`quiz-option ${selectedAnswer === option ? 'selected' : ''}`}
            style={{ visibility: hiddenOptions.includes(idx) ? 'hidden' : 'visible' }}
          >
            {option}
          </motion.button>
        ))}
      </div>

      <div style={{ marginTop: '40px', display: 'flex', justifyContent: 'center', gap: '20px' }}>
        {['🔥', '😂', '🤔', 'GG'].map((e, i) => (
          <motion.button 
            key={e} 
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.5 + (i * 0.1) }}
            whileHover={{ scale: 1.2, rotate: 10 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => sendTaunt(e)} 
            style={{ background: 'rgba(255,255,255,0.1)', border: 'none', borderRadius: '50%', width: '50px', height: '50px', cursor: 'pointer', fontSize: '1.5rem' }}
          >
            {e}
          </motion.button>
        ))}
      </div>
    </motion.div>
  );

  const renderGameOver = () => {
    const finalData = (useGameStore.getState() as any).finalResults;
    const playerResult = finalData?.players.find((p: any) => p.id === currentUser?.id);
    const opponentResult = finalData?.players.find((p: any) => p.id !== currentUser?.id);

    return (
      <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} style={{ textAlign: 'center' }}>
        <motion.div
          animate={{ rotate: [0, -10, 10, -10, 0], scale: [1, 1.1, 1] }}
          transition={{ repeat: Infinity, duration: 2 }}
        >
          <Trophy size={100} color={finalData?.winnerId === currentUser?.id ? "gold" : "#94a3b8"} style={{ filter: 'drop-shadow(0 0 20px gold)' }} />
        </motion.div>
        <h2 style={{ fontSize: '3rem', margin: '20px 0', fontWeight: 900 }}>{finalData?.winnerId === currentUser?.id ? 'VICTORY!' : 'GAME OVER'}</h2>
        <div className="final-stats" style={{ display: 'flex', gap: '20px', marginBottom: '40px' }}>
          <div className="stat-pill" style={{ flex: 1, background: 'rgba(99, 102, 241, 0.1)', border: '2px solid var(--primary)' }}>
            <p style={{ fontWeight: 800, color: 'var(--primary-bright)' }}>YOU</p>
            <p className="stat-val" style={{ fontSize: '3rem', margin: '10px 0' }}><AnimatedCounter value={playerResult?.score} /></p>
            <p style={{ color: 'var(--accent)', fontWeight: 800 }}>{playerResult?.eloChange > 0 ? '+' : ''}{playerResult?.eloChange} ELO</p>
          </div>
          <div className="stat-pill" style={{ flex: 1 }}>
            <p style={{ fontWeight: 800, color: 'var(--text-muted)' }}>{opponent?.toUpperCase()}</p>
            <p className="stat-val" style={{ fontSize: '3rem', margin: '10px 0' }}><AnimatedCounter value={opponentResult?.score} /></p>
            <p style={{ fontWeight: 800 }}>{opponentResult?.newElo} RATING</p>
          </div>
        </div>
        <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => { resetGame(); navigate('/dashboard'); }} className="btn-action" style={{ width: '100%', height: '70px', fontSize: '1.2rem' }}>RETURN TO BASE</motion.button>
      </motion.div>
    );
  };

  const containerClass = `match-page ${timeLeft <= 5 && (state === MatchState.ROUND || state === MatchState.SUDDEN_DEATH) ? 'state-critical' : ''} ${state === MatchState.SUDDEN_DEATH ? 'state-sudden-death' : ''}`;

  return (
    <div className={containerClass}>
      <div className="glass-panel" style={{ minHeight: '600px', position: 'relative', overflow: 'hidden' }}>
        {showFlash && <div className="flash-effect" style={{ animation: 'flashAnim 0.4s ease-out' }} />}
        <AnimatePresence>
          {taunt && (
            <motion.div 
              initial={{ y: 50, opacity: 0, scale: 0 }} animate={{ y: -120, opacity: 1, scale: 1.5 }} exit={{ opacity: 0, scale: 0 }}
              style={{ position: 'absolute', right: '40px', bottom: '120px', fontSize: '3rem', zIndex: 100 }}
            >
              {taunt}
            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence mode="wait">
          {state === MatchState.LOBBY && renderLobby()}
          {state === MatchState.MATCH_START && (
            <motion.div key="countdown" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="countdown-view" style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', justifyContent: 'center', height: '100%' }}>
              <h2 style={{ color: 'var(--text-muted)', fontSize: '2rem' }}>GET READY</h2>
              <motion.div key={countdown} initial={{ scale: 2.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 200 }} className="countdown-number" style={{ fontSize: '10rem', fontWeight: 900, color: 'var(--primary)' }}>{countdown}</motion.div>
            </motion.div>
          )}
          {(state === MatchState.ROUND || state === MatchState.SUDDEN_DEATH) && renderRound()}
          {state === MatchState.RESULT && (
            <motion.div key="result" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} style={{ textAlign: 'center' }}>
              <h3 style={{ color: 'var(--text-muted)', fontSize: '1.2rem', fontWeight: 800 }}>CORRECT ANSWER</h3>
              <motion.h2 initial={{ y: 20 }} animate={{ y: 0 }} style={{ color: 'var(--accent)', fontSize: '3.5rem', margin: '20px 0', fontWeight: 900 }}>{correctAnswer}</motion.h2>
              <div className="player-results" style={{ display: 'flex', gap: '20px', marginTop: '40px' }}>
                {results?.map((res, idx) => (
                  <motion.div 
                    initial={{ y: 50, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: idx * 0.2 }}
                    key={idx} 
                    className={`stat-pill ${res.correct ? 'correct' : 'wrong'}`} 
                    style={{ flex: 1, background: res.correct ? 'rgba(16, 185, 129, 0.1)' : 'rgba(244, 63, 94, 0.1)', borderColor: res.correct ? 'var(--accent)' : 'var(--secondary)' }}
                  >
                    <p style={{ fontWeight: 800 }}>{res.playerId === currentUser?.id ? 'YOU' : opponent}</p>
                    <p className="stat-val" style={{ fontSize: '2.5rem', margin: '10px 0' }}><AnimatedCounter value={res.score} /></p>
                    {res.correct && <span style={{ color: 'var(--accent)', fontWeight: 800 }}>+STREAK {res.streak}</span>}
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}
          {state === MatchState.GAME_OVER && renderGameOver()}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default Match;
