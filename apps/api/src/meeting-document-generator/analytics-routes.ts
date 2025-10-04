import { Router } from 'express';
import { DocumentGenerationAnalyticsService } from './analytics-service';
import { requireAuth } from '../auth/middleware';

const router = Router();
const analyticsService = new DocumentGenerationAnalyticsService();

router.get('/overview', requireAuth, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const orgId = req.user?.organizationId;

    if (!orgId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate as string) : new Date();

    const overview = await analyticsService.getAnalyticsOverview(orgId, {
      startDate: start,
      endDate: end
    });

    res.json(overview);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/generation-time', requireAuth, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const orgId = req.user?.organizationId;

    if (!orgId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate as string) : new Date();

    const metrics = await analyticsService.getGenerationTimeAnalytics(orgId, {
      startDate: start,
      endDate: end
    });

    res.json(metrics);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/quality', requireAuth, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const orgId = req.user?.organizationId;

    if (!orgId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate as string) : new Date();

    const metrics = await analyticsService.getQualityMetrics(orgId, {
      startDate: start,
      endDate: end
    });

    res.json(metrics);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/confidence', requireAuth, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const orgId = req.user?.organizationId;

    if (!orgId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate as string) : new Date();

    const metrics = await analyticsService.getConfidenceScoreAnalytics(orgId, {
      startDate: start,
      endDate: end
    });

    res.json(metrics);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/usage', requireAuth, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const orgId = req.user?.organizationId;

    if (!orgId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate as string) : new Date();

    const insights = await analyticsService.getUsagePatternInsights(orgId, {
      startDate: start,
      endDate: end
    });

    res.json(insights);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/team', requireAuth, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const orgId = req.user?.organizationId;

    if (!orgId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate as string) : new Date();

    const metrics = await analyticsService.getTeamEffectivenessMetrics(orgId, {
      startDate: start,
      endDate: end
    });

    res.json(metrics);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/recommendations', requireAuth, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const orgId = req.user?.organizationId;

    if (!orgId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate as string) : new Date();

    const recommendations = await analyticsService.getOptimizationRecommendations(orgId, {
      startDate: start,
      endDate: end
    });

    res.json(recommendations);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
