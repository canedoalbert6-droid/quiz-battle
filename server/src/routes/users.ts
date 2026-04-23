import { Router } from 'express';
import { prisma } from '../app.js';
import { authMiddleware } from '../middleware/auth.js';
import type { AuthRequest } from '../middleware/auth.js';

const router = Router();

router.get('/profile', authMiddleware, async (req: AuthRequest, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user?.userId }
    });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const { passwordHash, ...safeUser } = user;
    res.json(safeUser);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/profile/title', authMiddleware, async (req: AuthRequest, res) => {
  const { title } = req.body;
  if (title === undefined) return res.status(400).json({ error: 'Title is required' });

  try {
    const user = await prisma.user.findUnique({ where: { id: req.user?.userId } });
    if (!user) return res.status(404).json({ error: 'User not found' });

    // Validate that the user owns the title
    if (title !== null && !user.titles.split(',').includes(title)) {
      return res.status(403).json({ error: 'You do not own this title' });
    }

    const updatedUser = await prisma.user.update({
      where: { id: req.user?.userId },
      data: { activeTitle: title },
      select: {
        id: true,
        username: true,
        email: true,
        currentElo: true,
        totalGames: true,
        wins: true,
        losses: true,
        titles: true,
        activeTitle: true
      }
    });

    res.json(updatedUser);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/leaderboard', async (req, res) => {
  try {
    const topPlayers = await prisma.user.findMany({
      orderBy: { currentElo: 'desc' },
      take: 10,
      select: {
        id: true,
        username: true,
        currentElo: true,
        wins: true,
        totalGames: true,
      }
    });
    res.json(topPlayers);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
