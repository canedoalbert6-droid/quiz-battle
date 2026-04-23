import { Router } from 'express';
import { prisma } from '../app.js';
import { authMiddleware } from '../middleware/auth.js';

const router = Router();

// Get questions by category
router.get('/', authMiddleware, async (req, res) => {
  const { category, limit = 10 } = req.query;

  try {
    const questions = await prisma.question.findMany({
      where: category ? { category: String(category) } : {},
      take: Number(limit),
    });
    res.json(questions);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get categories
router.get('/categories', async (req, res) => {
  try {
    const categories = await prisma.question.findMany({
      select: { category: true },
      distinct: ['category'],
    });
    res.json(categories.map(c => c.category));
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
