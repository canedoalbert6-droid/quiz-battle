import { Server, Socket } from 'socket.io';
import { prisma } from '../app.js';

export enum MatchState {
  LOBBY = 'LOBBY',
  MATCH_START = 'MATCH_START',
  ROUND = 'ROUND',
  RESULT = 'RESULT',
  SUDDEN_DEATH = 'SUDDEN_DEATH',
  GAME_OVER = 'GAME_OVER',
}

interface Player {
  id: string;
  socketId: string;
  username: string;
  elo: number;
  ready: boolean;
  score: number;
  streak: number;
  vote?: string;
  powerups: {
    fiftyFifty: boolean;
    doubleDown: boolean;
    sabotage: boolean;
  };
  // Stat tracking
  correctCount: number;
  totalTimeTaken: number;
  maxDeficit: number;
  activeTitle: string | null;
  answered?: boolean;
  lastAnswer?: { answer: string; timeTaken: number };
}

interface Question {
  id: string;
  questionText: string;
  correctAnswer: string;
  wrongAnswers: string; // SQLite string format
  category: string;
  difficulty: string;
}

interface MatchRoom {
  id: string;
  players: Player[];
  state: MatchState;
  currentRound: number;
  totalRounds: number;
  questions: Question[];
  currentOptions: string[]; // Track current round options
  timer: NodeJS.Timeout | null;
  timeLeft: number;
  categoryOptions: string[];
}

export class MatchManager {
  private io: Server;
  private rooms: Map<string, MatchRoom> = new Map();
  private userToRoom: Map<string, string> = new Map(); // Track which user in which room
  private queue: Player[] = [];

  constructor(io: Server) {
    this.io = io;
  }

  public handleConnection(socket: Socket, user: any) {
    const userId = user.userId;

    socket.on('join_queue', async () => {
      if (this.queue.find(p => p.id === userId)) return;
      const dbUser = await prisma.user.findUnique({ where: { id: userId } });
      const player: Player = {
        id: userId,
        socketId: socket.id,
        username: dbUser?.username || 'Unknown',
        elo: dbUser?.currentElo || 1200,
        ready: false,
        score: 0,
        streak: 0,
        powerups: {
          fiftyFifty: false,
          doubleDown: false,
          sabotage: false,
        },
        correctCount: 0,
        totalTimeTaken: 0,
        maxDeficit: 0,
        activeTitle: dbUser?.activeTitle || null,
      };
      this.queue.push(player);
      socket.emit('queue_joined');
      if (this.queue.length >= 2) {
        const p1 = this.queue.shift()!;
        const p2 = this.queue.shift()!;
        await this.createMatch(p1, p2);
      }
    });

    socket.on('player_ready', (roomId: string) => {
      this.handlePlayerReady(roomId, userId, socket);
    });

    socket.on('vote_category', (data: { roomId: string; category: string }) => {
      this.handleVote(data.roomId, userId, data.category);
    });

    socket.on('send_taunt', (data: { roomId: string; emoji: string }) => {
      socket.to(data.roomId).emit('receive_taunt', { emoji: data.emoji });
    });

    socket.on('use_powerup', (data: { roomId: string; type: 'fiftyFifty' | 'doubleDown' | 'sabotage' }) => {
      this.handlePowerup(data.roomId, userId, data.type);
    });

    socket.on('submit_answer', (data: { roomId: string; answer: string; timeTaken: number }) => {
      this.handleAnswerSubmission(data.roomId, userId, data.answer, data.timeTaken);
    });

    socket.on('disconnect', () => {
      this.handleDisconnect(userId);
    });
  }

  private async createMatch(p1: Player, p2: Player) {
    const roomId = `match_${Date.now()}`;
    const allCategories = await prisma.question.findMany({ select: { category: true }, distinct: ['category'] });
    const categoryOptions = allCategories.length > 0 
      ? allCategories.map(c => c.category).sort(() => Math.random() - 0.5).slice(0, 3)
      : ['General'];

    const room: MatchRoom = {
      id: roomId,
      players: [p1, p2],
      state: MatchState.LOBBY,
      currentRound: 0,
      totalRounds: 10,
      questions: [],
      currentOptions: [],
      timer: null,
      timeLeft: 0,
      categoryOptions,
    };

    this.rooms.set(roomId, room);
    this.userToRoom.set(p1.id, roomId);
    this.userToRoom.set(p2.id, roomId);

    this.io.to(p1.socketId).emit('match_found', { roomId, opponent: p2.username, categories: categoryOptions, activeTitle: p1.activeTitle });
    this.io.to(p2.socketId).emit('match_found', { roomId, opponent: p1.username, categories: categoryOptions, activeTitle: p2.activeTitle });
  }

  private handlePlayerReady(roomId: string, playerId: string, socket: Socket) {
    const room = this.rooms.get(roomId);
    if (!room) return;
    socket.join(roomId);
    const player = room.players.find(p => p.id === playerId);
    if (player && !player.ready) {
      player.ready = true;
      player.socketId = socket.id;
      this.io.to(roomId).emit('player_ready_status', { playerId, ready: true });
    }
    if (room.players.every(p => p.ready)) {
      this.prepareMatch(room);
    }
  }

  private handleVote(roomId: string, playerId: string, category: string) {
    const room = this.rooms.get(roomId);
    if (!room) return;
    const player = room.players.find(p => p.id === playerId);
    if (player) player.vote = category;
    this.io.to(roomId).emit('player_voted', { playerId });
  }

  private async prepareMatch(room: MatchRoom) {
    const votes: Record<string, number> = {};
    room.players.forEach(p => {
      if (p.vote) votes[p.vote] = (votes[p.vote] || 0) + 1;
    });
    
    let selectedCategory = room.categoryOptions[0] || 'General';
    let maxVotes = -1;
    for (const cat in votes) {
      if (votes[cat]! > maxVotes) {
        maxVotes = votes[cat]!;
        selectedCategory = cat;
      }
    }

    const getRandomQuestions = async (diff: string, count: number) => {
      const all = await prisma.question.findMany({ where: { category: selectedCategory, difficulty: diff } });
      return all.sort(() => Math.random() - 0.5).slice(0, count);
    };

    const easyQ = await getRandomQuestions('Easy', 3);
    const mediumQ = await getRandomQuestions('Medium', 4);
    const hardQ = await getRandomQuestions('Hard', 3);
    
    room.questions = [...easyQ, ...mediumQ, ...hardQ];
    
    if (room.questions.length < 10) {
      const more = await prisma.question.findMany({ 
        where: { category: selectedCategory, id: { notIn: room.questions.map(q => q.id) } },
        take: 10 - room.questions.length 
      });
      room.questions.push(...more);
    }

    if (room.questions.length < 10) {
      const evenMore = await prisma.question.findMany({
        where: { id: { notIn: room.questions.map(q => q.id) } },
        take: 10 - room.questions.length
      });
      room.questions.push(...evenMore);
    }

    this.startMatch(room);
  }

  private startMatch(room: MatchRoom) {
    room.state = MatchState.MATCH_START;
    this.io.to(room.id).emit('state_change', { state: room.state });
    let countdown = 3;
    const interval = setInterval(() => {
      this.io.to(room.id).emit('countdown', countdown);
      if (countdown <= 0) {
        clearInterval(interval);
        this.nextRound(room);
      }
      countdown--;
    }, 1000);
  }

  private nextRound(room: MatchRoom) {
    if (!this.rooms.has(room.id)) return;
    room.currentRound++;
    if (room.currentRound > room.totalRounds) {
      this.endMatch(room);
      return;
    }
    room.state = MatchState.ROUND;
    const question = room.questions[room.currentRound - 1];
    
    room.currentOptions = [question.correctAnswer, ...question.wrongAnswers.split(',')].sort(() => Math.random() - 0.5);

    const questionPayload = {
      id: question.id,
      text: question.questionText,
      options: room.currentOptions,
      category: question.category,
      round: room.currentRound,
    };
    
    if (room.currentRound <= 3) room.timeLeft = 15;
    else if (room.currentRound <= 7) room.timeLeft = 12;
    else room.timeLeft = 10;

    this.io.to(room.id).emit('state_change', { state: room.state, question: questionPayload, timeLeft: room.timeLeft });
    
    if (room.timer) clearInterval(room.timer);

    room.timer = setInterval(() => {
      room.timeLeft--;
      if (room.timeLeft <= 0) this.handleRoundTimeout(room);
    }, 1000);
  }

  private handleRoundTimeout(room: MatchRoom) {
    if (room.timer) clearInterval(room.timer);
    this.showResult(room);
  }

  private handlePowerup(roomId: string, playerId: string, type: 'fiftyFifty' | 'doubleDown' | 'sabotage') {
    const room = this.rooms.get(roomId);
    if (!room || room.state !== MatchState.ROUND) return;
    const player = room.players.find(p => p.id === playerId);
    if (!player || (player.powerups as any)[type]) return;

    if (type === 'sabotage' && player.streak < 3) return;

    (player.powerups as any)[type] = true;
    
    if (type === 'fiftyFifty') {
      const question = room.questions[room.currentRound - 1];
      const wrongIndices: number[] = [];
      room.currentOptions.forEach((opt, idx) => {
        if (opt !== question.correctAnswer && wrongIndices.length < 2) {
          wrongIndices.push(idx);
        }
      });
      this.io.to(player.socketId).emit('fifty_fifty_indices', { indices: wrongIndices });
    } else if (type === 'sabotage') {
      const opponent = room.players.find(p => p.id !== playerId);
      if (opponent) this.io.to(opponent.socketId).emit('sabotaged', { type: 'blur' });
    }
    
    this.io.to(room.id).emit('powerup_used', { playerId, type });
  }

  private handleAnswerSubmission(roomId: string, playerId: string, answer: string, timeTaken: number) {
    const room = this.rooms.get(roomId);
    if (!room || (room.state !== MatchState.ROUND && room.state !== MatchState.SUDDEN_DEATH)) return;
    const player = room.players.find(p => p.id === playerId);
    if (!player || player.answered) return;

    player.answered = true;
    player.lastAnswer = { answer, timeTaken };
    player.totalTimeTaken += timeTaken;
    
    const question = room.questions[room.currentRound - 1];
    
    if (answer === question.correctAnswer) {
      if (room.state === MatchState.SUDDEN_DEATH) {
        this.endMatch(room, undefined, playerId);
        return;
      }
      player.correctCount++;
      player.streak++;
      player.score += this.calculatePoints(100, 15000, timeTaken, player.streak, player.powerups, player.activeTitle);
    } else {
      player.streak = 0;
    }

    if (room.players.every(p => p.answered)) {
      if (room.state === MatchState.ROUND) this.showResult(room);
      else if (room.state === MatchState.SUDDEN_DEATH) this.nextSuddenDeathRound(room);
    }
  }

  private calculatePoints(base: number, limit: number, taken: number, streak: number, powerups: any, activeTitle: string | null): number {
    const speedBonus = Math.max(0, Math.floor((limit - taken) / 100));
    const streakBonus = streak > 1 ? (streak - 1) * 20 : 0;
    
    let multiplier = 1.0;
    if (activeTitle === 'The Speed Demon') multiplier = 1.1;
    if (activeTitle === 'The Sniper') multiplier = 1.05; // Base boost for precision

    let total = Math.floor(base * multiplier) + speedBonus + streakBonus;
    
    if (powerups.fiftyFifty) total = Math.floor(total * 0.5);
    if (powerups.doubleDown) total = total * 2;
    return total;
  }

  private showResult(room: MatchRoom) {
    if (room.timer) clearInterval(room.timer);
    room.state = MatchState.RESULT;
    const question = room.questions[room.currentRound - 1];
    
    // Update maxDeficit
    const p1 = room.players[0];
    const p2 = room.players[1];
    p1.maxDeficit = Math.max(p1.maxDeficit, p2.score - p1.score);
    p2.maxDeficit = Math.max(p2.maxDeficit, p1.score - p2.score);

    const results = room.players.map(p => ({
      playerId: p.id,
      score: p.score,
      streak: p.streak,
      correct: p.lastAnswer?.answer === question.correctAnswer,
    }));
    this.io.to(room.id).emit('state_change', { state: room.state, results, correctAnswer: question.correctAnswer });
    
    room.players.forEach(p => {
      p.answered = false;
      p.powerups.fiftyFifty = false; // Reset per round
      p.powerups.doubleDown = false;
    });
    
    setTimeout(() => { if (this.rooms.has(room.id)) this.nextRound(room); }, 4000);
  }

  private async endMatch(room: MatchRoom, forfeitedPlayerId?: string, suddenDeathWinnerId?: string) {
    if (room.timer) clearInterval(room.timer);

    if (!forfeitedPlayerId && !suddenDeathWinnerId && room.players[0].score === room.players[1].score) {
      this.startSuddenDeath(room);
      return;
    }

    room.state = MatchState.GAME_OVER;
    const p1 = room.players[0]!;
    const p2 = room.players[1]!;
    
    let winnerId = suddenDeathWinnerId || null;
    let s1 = 0.5, s2 = 0.5;
    
    if (forfeitedPlayerId) {
      winnerId = forfeitedPlayerId === p1.id ? p2.id : p1.id;
      s1 = forfeitedPlayerId === p1.id ? 0 : 1;
      s2 = forfeitedPlayerId === p2.id ? 0 : 1;
    } else if (suddenDeathWinnerId) {
      s1 = suddenDeathWinnerId === p1.id ? 1 : 0;
      s2 = suddenDeathWinnerId === p2.id ? 1 : 0;
    } else {
      if (p1.score > p2.score) { winnerId = p1.id; s1 = 1; s2 = 0; }
      else if (p2.score > p1.score) { winnerId = p2.id; s1 = 0; s2 = 1; }
    }

    const K = 32;
    const E1 = 1 / (1 + Math.pow(10, (p2.elo - p1.elo) / 400));
    const E2 = 1 / (1 + Math.pow(10, (p1.elo - p2.elo) / 400));
    
    // Unstoppable perk: 1.1x ELO gain
    const eloGain1 = Math.round(K * (s1 - E1));
    const eloGain2 = Math.round(K * (s2 - E2));
    
    const finalEloGain1 = (s1 === 1 && p1.activeTitle === 'Unstoppable') ? Math.round(eloGain1 * 1.1) : eloGain1;
    const finalEloGain2 = (s2 === 1 && p2.activeTitle === 'Unstoppable') ? Math.round(eloGain2 * 1.1) : eloGain2;

    const newElo1 = p1.elo + finalEloGain1;
    const newElo2 = p2.elo + finalEloGain2;

    try {
      const p1Data = await prisma.user.findUnique({ where: { id: p1.id }, select: { titles: true } });
      const p2Data = await prisma.user.findUnique({ where: { id: p2.id }, select: { titles: true } });

      const currentTitles1 = p1Data?.titles ? p1Data.titles.split(',') : [];
      const currentTitles2 = p2Data?.titles ? p2Data.titles.split(',') : [];

      const evaluateTitles = (player: Player, opponentScore: number, currentTitles: string[], won: boolean) => {
        const newEarned: string[] = [];
        const accuracy = player.correctCount / room.totalRounds;
        const avgTime = player.totalTimeTaken / room.totalRounds;

        if (won && accuracy >= 0.9 && avgTime >= 5000 && !currentTitles.includes("The Sniper")) newEarned.push("The Sniper");
        if (won && avgTime <= 1500 && accuracy >= 0.7 && !currentTitles.includes("The Speed Demon")) newEarned.push("The Speed Demon");
        if (won && player.maxDeficit >= 500 && !currentTitles.includes("The Comeback Kid")) newEarned.push("The Comeback Kid");
        if (won && player.streak >= 5 && !currentTitles.includes("Unstoppable")) newEarned.push("Unstoppable");
        if (won && player.score >= 1000 && !currentTitles.includes("Grandmaster")) newEarned.push("Grandmaster");
        
        return newEarned;
      };

      const newTitles1 = evaluateTitles(p1, p2.score, currentTitles1, s1 === 1);
      const newTitles2 = evaluateTitles(p2, p1.score, currentTitles2, s2 === 1);
      
      const updatedTitles1 = [...currentTitles1, ...newTitles1].join(',');
      const updatedTitles2 = [...currentTitles2, ...newTitles2].join(',');

      await prisma.$transaction([
        prisma.match.create({
          data: {
            id: room.id, player1Id: p1.id, player2Id: p2.id, winnerId, status: forfeitedPlayerId ? 'aborted' : 'completed',
            results: { create: [{ playerId: p1.id, score: p1.score, eloChange: finalEloGain1 }, { playerId: p2.id, score: p2.score, eloChange: finalEloGain2 }] },
            eloHistory: { create: [{ userId: p1.id, eloAfter: newElo1 }, { userId: p2.id, eloAfter: newElo2 }] }
          }
        }),
        prisma.user.update({ 
          where: { id: p1.id }, 
          data: { 
            currentElo: newElo1, 
            totalGames: { increment: 1 }, 
            wins: { increment: s1 === 1 ? 1 : 0 }, 
            losses: { increment: s1 === 0 ? 1 : 0 }, 
            titles: updatedTitles1
          } 
        }),
        prisma.user.update({ 
          where: { id: p2.id }, 
          data: { 
            currentElo: newElo2, 
            totalGames: { increment: 1 }, 
            wins: { increment: s2 === 1 ? 1 : 0 }, 
            losses: { increment: s2 === 0 ? 1 : 0 },
            titles: updatedTitles2
          } 
        })
      ]);
    } catch (err) { console.error("Match result saving failed:", err); }

    this.io.to(room.id).emit('state_change', { 
      state: room.state,
      finalResults: { winnerId, players: [{ id: p1.id, username: p1.username, score: p1.score, newElo: newElo1, eloChange: finalEloGain1 }, { id: p2.id, username: p2.username, score: p2.score, newElo: newElo2, eloChange: finalEloGain2 }] }
    });

    this.userToRoom.delete(p1.id);
    this.userToRoom.delete(p2.id);
    this.rooms.delete(room.id);
  }

  private async startSuddenDeath(room: MatchRoom) {
    room.state = MatchState.SUDDEN_DEATH;
    this.io.to(room.id).emit('state_change', { state: room.state });
    this.nextSuddenDeathRound(room);
  }

  private async nextSuddenDeathRound(room: MatchRoom) {
    const question = await prisma.question.findFirst({ where: { difficulty: 'Hard' }, skip: Math.floor(Math.random() * 10) });
    if (!question) { this.endMatch(room, undefined, room.players[0].id); return; }

    room.currentOptions = [question.correctAnswer, ...question.wrongAnswers].sort(() => Math.random() - 0.5);

    const questionPayload = {
      id: question.id,
      text: "SUDDEN DEATH: " + question.questionText,
      options: room.currentOptions,
      category: question.category,
      round: 99,
    };
    room.questions.push(question as any);
    room.currentRound = room.questions.length;
    room.timeLeft = 10;

    this.io.to(room.id).emit('state_change', { state: room.state, question: questionPayload, timeLeft: room.timeLeft });
    room.players.forEach(p => p.answered = false);
    
    if (room.timer) clearInterval(room.timer);
    room.timer = setInterval(() => {
      room.timeLeft--;
      if (room.timeLeft <= 0) this.nextSuddenDeathRound(room);
    }, 1000);
  }

  private handleDisconnect(playerId: string) {
    this.queue = this.queue.filter(p => p.id !== playerId);
    const roomId = this.userToRoom.get(playerId);
    if (roomId) {
      const room = this.rooms.get(roomId);
      if (room && room.state !== MatchState.GAME_OVER) {
        this.endMatch(room, playerId); // End match by forfeit
      }
    }
  }
}
