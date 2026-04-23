import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuthStore } from '../store/useAuthStore';
import { useGameStore } from '../store/useGameStore';
import { getSocket } from '../services/socket';
import { Trophy, LogOut, Swords, Target, TrendingUp, Settings, ChevronRight, Zap } from 'lucide-react';
import axios from 'axios';
import AnimatedCounter from '../components/AnimatedCounter';

const Dashboard: React.FC = () => {
  const user = useAuthStore(state => state.user);
  const token = useAuthStore(state => state.token);
  const logout = useAuthStore(state => state.logout);
  const setUser = useAuthStore(state => state.setUser);
  const setRoom = useGameStore(state => state.setRoom);
  const navigate = useNavigate();
  
  const [isSearching, setIsSearching] = useState(false);
  const [showTitleSelector, setShowTitleSelector] = useState(false);
  const [equipping, setEquipping] = useState(false);

  const titlesList = user?.titles ? user.titles.split(',').filter(Boolean) : [];

  useEffect(() => {
    if (!token) {
      navigate('/');
      return;
    }

    const fetchProfile = async () => {
      try {
        const res = await axios.get(`http://${window.location.hostname}:5001/api/users/profile`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setUser(res.data);
      } catch (err) {
        console.error("Failed to refresh profile", err);
      }
    };
    fetchProfile();

    const socket = getSocket(token);
    const onMatchFound = (data: any) => {
      setRoom(data.roomId, data.opponent);
      navigate('/match');
    };
    socket.on('match_found', onMatchFound);
    return () => { socket.off('match_found', onMatchFound); };
  }, [token, navigate, setRoom, setUser]);

  const joinQueue = () => {
    setIsSearching(true);
    getSocket(token!).emit('join_queue');
  };

  const equipTitle = async (title: string | null) => {
    setEquipping(true);
    try {
      const res = await axios.put(`http://${window.location.hostname}:5001/api/users/profile/title`, 
        { title }, 
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setUser(res.data);
      setShowTitleSelector(false);
    } catch (err) {
      console.error("Failed to equip title", err);
    } finally {
      setEquipping(false);
    }
  };

  const getPerkDescription = (title: string) => {
    switch (title) {
      case 'The Speed Demon': return '1.1x Base Points Multiplier';
      case 'The Sniper': return '1.05x Base Points Multiplier';
      case 'Unstoppable': return '1.1x ELO Gain for wins';
      case 'Grandmaster': return 'Legendary Status';
      case 'The Comeback Kid': return 'Master of Underdogs';
      default: return 'No Perk';
    }
  };

  return (
    <div className="dashboard-page">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass-panel">
        <nav style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px' }}>
          <div>
            <motion.h1 initial={{ x: -20 }} animate={{ x: 0 }} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '10px' }}>
              QUIZ BATTLE <Swords size={32} style={{ color: 'var(--secondary)' }} />
            </motion.h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '5px' }}>
              <p style={{ color: 'var(--text-muted)', margin: 0 }}>Welcome, <span style={{ color: 'var(--primary-bright)', fontWeight: 800 }}>{user?.username}</span></p>
              {user?.activeTitle && (
                <span style={{ fontSize: '0.7rem', background: 'var(--primary)', padding: '2px 8px', borderRadius: '6px', fontWeight: 900, textTransform: 'uppercase' }}>
                  {user.activeTitle}
                </span>
              )}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <motion.button 
              whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
              onClick={() => setShowTitleSelector(true)}
              style={{ background: 'rgba(99, 102, 241, 0.1)', border: '1px solid var(--primary)', padding: '12px', borderRadius: '16px', color: 'var(--primary-bright)', cursor: 'pointer' }}
            >
              <Settings size={20} />
            </motion.button>
            <motion.button 
              whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
              onClick={() => logout()} 
              style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid var(--glass-border)', padding: '12px 24px', borderRadius: '16px', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem', fontWeight: 700 }}
            >
              <LogOut size={18} /> Logout
            </motion.button>
          </div>
        </nav>
        
        <div className="stats-box" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px' }}>
          <motion.div whileHover={{ y: -5, borderColor: 'var(--primary)' }} className="stat-pill" onClick={() => navigate('/leaderboard')} style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: '10px', padding: '24px' }}>
            <TrendingUp size={32} color="var(--primary)" />
            <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px' }}>ELO RATING</span>
            <span style={{ fontSize: '2.5rem', fontWeight: 900 }}><AnimatedCounter value={user?.currentElo || 1200} /></span>
          </motion.div>
          <motion.div whileHover={{ y: -5 }} className="stat-pill" style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '24px' }}>
            <Target size={32} color="var(--secondary)" />
            <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px' }}>TOTAL MATCHES</span>
            <span style={{ fontSize: '2.5rem', fontWeight: 900 }}><AnimatedCounter value={user?.totalGames || 0} /></span>
          </motion.div>
          <motion.div whileHover={{ y: -5 }} className="stat-pill" style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '24px' }}>
            <Trophy size={32} color="var(--accent)" />
            <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px' }}>VICTORIES</span>
            <span style={{ fontSize: '2.5rem', fontWeight: 900 }}><AnimatedCounter value={user?.wins || 0} /></span>
          </motion.div>
        </div>

        <div style={{ marginTop: '60px', position: 'relative', display: 'flex', justifyContent: 'center' }}>
          <AnimatePresence>
            {isSearching && (
              <>
                <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1.5, opacity: 0 }} exit={{ opacity: 0 }} transition={{ repeat: Infinity, duration: 2 }} style={{ position: 'absolute', width: '300px', height: '100px', background: 'var(--primary)', borderRadius: '30px', filter: 'blur(20px)', zIndex: 0 }} />
                <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 2, opacity: 0 }} exit={{ opacity: 0 }} transition={{ repeat: Infinity, duration: 2, delay: 0.5 }} style={{ position: 'absolute', width: '300px', height: '100px', background: 'var(--secondary)', borderRadius: '30px', filter: 'blur(30px)', zIndex: 0 }} />
              </>
            )}
          </AnimatePresence>
          <motion.button onClick={joinQueue} disabled={isSearching} whileHover={!isSearching ? { scale: 1.02, y: -2 } : {}} whileTap={!isSearching ? { scale: 0.98 } : {}} className="btn-action" style={{ width: '100%', height: '120px', fontSize: '2rem', position: 'relative', zIndex: 1, borderRadius: '30px' }}>
            {isSearching ? <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}><motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 2, ease: "linear" }}><Target size={48} /></motion.div><motion.span animate={{ opacity: [1, 0.5, 1] }} transition={{ repeat: Infinity, duration: 1.5 }}>SEARCHING...</motion.span></div> : <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}><Swords size={48} /> <span style={{ fontWeight: 900, letterSpacing: '2px' }}>FIND BATTLE</span></div>}
          </motion.button>
        </div>
      </motion.div>

      {/* Title Selector Modal */}
      <AnimatePresence>
        {showTitleSelector && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(10px)', zIndex: 2000, display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '20px' }}>
            <motion.div initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }} className="glass-panel" style={{ maxWidth: '500px', border: '1px solid var(--primary)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
                <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '10px' }}><Zap size={24} color="var(--primary-bright)" /> PERK ARSENAL</h2>
                <button onClick={() => setShowTitleSelector(false)} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer', fontSize: '1.5rem' }}>&times;</button>
              </div>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <motion.div 
                  whileHover={{ scale: 1.02 }} onClick={() => !equipping && equipTitle(null)}
                  style={{ padding: '16px', borderRadius: '16px', background: user?.activeTitle === null ? 'rgba(99, 102, 241, 0.2)' : 'rgba(255,255,255,0.05)', border: user?.activeTitle === null ? '2px solid var(--primary)' : '1px solid var(--glass-border)', cursor: 'pointer' }}
                >
                  <p style={{ fontWeight: 800, margin: 0 }}>No Title / Perk</p>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '4px 0 0 0' }}>Standard gameplay mode</p>
                </motion.div>

                {titlesList.map((title: string) => (
                  <motion.div 
                    key={title} whileHover={{ scale: 1.02 }} onClick={() => !equipping && equipTitle(title)}
                    style={{ padding: '16px', borderRadius: '16px', background: user?.activeTitle === title ? 'rgba(99, 102, 241, 0.2)' : 'rgba(255,255,255,0.05)', border: user?.activeTitle === title ? '2px solid var(--primary)' : '1px solid var(--glass-border)', cursor: 'pointer' }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <p style={{ fontWeight: 900, margin: 0, color: 'var(--primary-bright)' }}>{title}</p>
                      {user?.activeTitle === title && <ChevronRight size={16} />}
                    </div>
                    <p style={{ fontSize: '0.8rem', color: 'var(--accent)', margin: '4px 0 0 0', fontWeight: 700 }}>PERK: {getPerkDescription(title)}</p>
                  </motion.div>
                ))}

                {titlesList.length === 0 && (
                  <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '20px' }}>No personality titles earned yet. Keep battling!</p>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Dashboard;
