import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Trophy, ArrowLeft } from 'lucide-react';
import axios from 'axios';
import AnimatedCounter from '../components/AnimatedCounter';

const Leaderboard: React.FC = () => {
  const navigate = useNavigate();
  const [leaders, setLeaders] = useState<any[]>([]);

  useEffect(() => {
    const fetchLeaders = async () => {
      try {
        const res = await axios.get(`http://${window.location.hostname}:5001/api/users/leaderboard`);
        setLeaders(res.data);
      } catch (err) {
        console.error("Failed to fetch leaderboard", err);
      }
    };
    fetchLeaders();
  }, []);

  const getRankColor = (index: number) => {
    switch (index) {
      case 0: return 'gold';
      case 1: return '#C0C0C0';
      case 2: return '#CD7F32';
      default: return 'var(--text-muted)';
    }
  };

  return (
    <div className="leaderboard-page">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="glass-panel"
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px', marginBottom: '40px' }}>
          <motion.button 
            whileHover={{ scale: 1.1, backgroundColor: 'rgba(255,255,255,0.1)' }}
            whileTap={{ scale: 0.9 }}
            onClick={() => navigate('/dashboard')} 
            style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid var(--glass-border)', padding: '12px', borderRadius: '14px', color: 'white', cursor: 'pointer' }}
          >
            <ArrowLeft size={24} />
          </motion.button>
          <h1 style={{ fontSize: '2rem', margin: 0 }}>HALL OF FAME</h1>
        </div>

        <div className="leaderboard-list" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {leaders.map((player, index) => (
            <motion.div 
              key={player.id}
              initial={{ x: -20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ delay: index * 0.05 }}
              whileHover={{ scale: 1.01, backgroundColor: 'rgba(255,255,255,0.05)' }}
              style={{ 
                display: 'flex', 
                alignItems: 'center', 
                padding: '20px 24px', 
                background: index < 3 ? 'rgba(99, 102, 241, 0.05)' : 'rgba(255, 255, 255, 0.02)',
                borderRadius: '20px',
                border: '1px solid',
                borderColor: index < 3 ? 'rgba(99, 102, 241, 0.2)' : 'var(--glass-border)',
                gap: '20px'
              }}
            >
              <div style={{ minWidth: '40px', fontSize: '1.5rem', fontWeight: 900, color: getRankColor(index) }}>
                {index === 0 ? <Trophy size={28} /> : index + 1}
              </div>
              
              <div style={{ flex: 1, textAlign: 'left' }}>
                <p style={{ fontWeight: 800, fontSize: '1.1rem', color: index < 3 ? 'white' : 'var(--text-main)' }}>
                  {player.username}
                  {player.titles && player.titles.split(',').map((t: string) => (
                    <span key={t} style={{ marginLeft: '10px', fontSize: '0.65rem', padding: '2px 8px', borderRadius: '6px', background: 'var(--primary)', color: 'white', textTransform: 'uppercase' }}>{t}</span>
                  ))}
                </p>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{player.wins} Wins • {player.totalGames} Games</p>
              </div>

              <div style={{ textAlign: 'right' }}>
                <p style={{ fontSize: '1.4rem', fontWeight: 900, color: 'var(--primary-bright)' }}>
                  <AnimatedCounter value={player.currentElo} />
                </p>
                <p style={{ fontSize: '0.65rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase' }}>ELO RATING</p>
              </div>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </div>
  );
};

export default Leaderboard;
