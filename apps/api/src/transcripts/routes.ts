import { Router } from 'express';

const router = Router();

// Simple transcripts endpoint that returns empty data
router.get('/', (req, res) => {
  res.json({
    success: true,
    data: []
  });
});

export default router;
