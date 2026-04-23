import { create } from 'zustand';

export const MatchState = {
  LOBBY: 'LOBBY',
  MATCH_START: 'MATCH_START',
  ROUND: 'ROUND',
  RESULT: 'RESULT',
  SUDDEN_DEATH: 'SUDDEN_DEATH',
  GAME_OVER: 'GAME_OVER',
} as const;

export type MatchState = typeof MatchState[keyof typeof MatchState];

interface GameState {
  roomId: string | null;
  opponent: string | null;
  state: MatchState;
  question: any | null;
  results: any[] | null;
  correctAnswer: string | null;
  countdown: number | null;
  finalResults: any | null;
  score: number;
  streak: number;
  
  setRoom: (roomId: string, opponent: string) => void;
  setState: (state: MatchState, data?: any, userId?: string) => void;
  setCountdown: (count: number) => void;
  resetGame: () => void;
}

export const useGameStore = create<GameState>((set) => ({
  roomId: null,
  opponent: null,
  state: MatchState.LOBBY,
  question: null,
  results: null,
  correctAnswer: null,
  countdown: null,
  finalResults: null,
  score: 0,
  streak: 0,

  setRoom: (roomId, opponent) => set({ roomId, opponent }),
  setState: (state, data, userId) => set(() => {
    const newState: any = { 
      state, 
      question: data?.question || null,
      results: data?.results || null,
      correctAnswer: data?.correctAnswer || null,
      finalResults: data?.finalResults || null
    };
    
    if (data?.results && userId) {
      const myRes = data.results.find((r: any) => r.playerId === userId);
      if (myRes) {
        newState.score = myRes.score;
        newState.streak = myRes.streak;
      }
    }
    
    return newState;
  }),
  setCountdown: (count) => set({ countdown: count }),
  resetGame: () => set({
    roomId: null,
    opponent: null,
    state: MatchState.LOBBY,
    question: null,
    results: null,
    correctAnswer: null,
    countdown: null,
    finalResults: null,
    score: 0,
    streak: 0
  }),
}));
