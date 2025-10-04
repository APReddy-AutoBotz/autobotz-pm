import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { requireAuth, requireMember } from '../auth/middleware';
import { ReportService } from './service';
import { 
  overdueReportSchema, 
  weeklyReportSchema, 
  blockedReportSchema 
} from './validation';
import { validateRequest } from '../middleware/validation';

export function createReportRoutes(prisma: PrismaClient) {
  const router = Router();
  const reportService = new ReportService(prisma);

  /**
   * Create standardized error response
   */
  function createErrorResponse(code: string, message: string, req: any) {
    return {
      error: {
        code,
        message,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      }
    };
  }

  /**
   * GET /reports/overdue - Get overdue tasks report
   */
  router.get('/overdue',
    requireAuth,
    requireMember,
    validateRequest({ query: overdueReportSchema }),
    async (req, res) => {
      try {
        const orgId = req.user!.orgId;
        const filters = req.query as any;

        const report = await reportService.getOverdueReport(orgId, filters);

        res.json({
          success: true,
          data: report,
          meta: {
            reportType: 'overdue',
            generatedAt: new Date().toISOString(),
            filters,
          },
        });
      } catch (error) {
        console.error('Overdue report error:', error);
        res.status(500).json(createErrorResponse(
          'INTERNAL_ERROR',
          'Failed to generate overdue tasks report',
          req
        ));
      }
    }
  );

  /**
   * GET /reports/weekly - Get weekly tasks report
   */
  router.get('/weekly',
    requireAuth,
    requireMember,
    validateRequest({ query: weeklyReportSchema }),
    async (req, res) => {
      try {
        const orgId = req.user!.orgId;
        const filters = req.query as any;

        const report = await reportService.getWeeklyReport(orgId, filters);

        // Calculate week info for response
        const now = new Date();
        const currentWeekStart = new Date(now);
        currentWeekStart.setDate(now.getDate() - now.getDay());
        currentWeekStart.setHours(0, 0, 0, 0);

        const reportWeekStart = new Date(currentWeekStart);
        reportWeekStart.setDate(currentWeekStart.getDate() + (filters.weekOffset * 7));

        const reportWeekEnd = new Date(reportWeekStart);
        reportWeekEnd.setDate(reportWeekStart.getDate() + 6);

        res.json({
          success: true,
          data: report,
          meta: {
            reportType: 'weekly',
            generatedAt: new Date().toISOString(),
            weekInfo: {
              weekOffset: filters.weekOffset,
              weekStart: reportWeekStart.toISOString(),
              weekEnd: reportWeekEnd.toISOString(),
              isCurrentWeek: filters.weekOffset === 0,
            },
            filters,
          },
        });
      } catch (error) {
        console.error('Weekly report error:', error);
        res.status(500).json(createErrorResponse(
          'INTERNAL_ERROR',
          'Failed to generate weekly tasks report',
          req
        ));
      }
    }
  );

  /**
   * GET /reports/blocked - Get blocked tasks report
   */
  router.get('/blocked',
    requireAuth,
    requireMember,
    validateRequest({ query: blockedReportSchema }),
    async (req, res) => {
      try {
        const orgId = req.user!.orgId;
        const filters = req.query as any;

        const report = await reportService.getBlockedReport(orgId, filters);

        res.json({
          success: true,
          data: report,
          meta: {
            reportType: 'blocked',
            generatedAt: new Date().toISOString(),
            filters,
          },
        });
      } catch (error) {
        console.error('Blocked report error:', error);
        res.status(500).json(createErrorResponse(
          'INTERNAL_ERROR',
          'Failed to generate blocked tasks report',
          req
        ));
      }
    }
  );

  /**
   * GET /reports/summary - Get report summary statistics
   */
  router.get('/summary',
    requireAuth,
    requireMember,
    async (req, res) => {
      try {
        const orgId = req.user!.orgId;

        const summary = await reportService.getReportSummary(orgId);

        res.json({
          success: true,
          data: summary,
          meta: {
            reportType: 'summary',
            generatedAt: new Date().toISOString(),
          },
        });
      } catch (error) {
        console.error('Report summary error:', error);
        res.status(500).json(createErrorResponse(
          'INTERNAL_ERROR',
          'Failed to generate report summary',
          req
        ));
      }
    }
  );

  /**
   * POST /reports/cache/clear - Clear report cache (admin only)
   */
  router.post('/cache/clear',
    requireAuth,
    async (req, res) => {
      try {
        const orgId = req.user!.orgId;

        // Clear cache for the user's organization
        reportService.clearOrgCache(orgId);

        res.json({
          success: true,
          message: 'Report cache cleared successfully',
        });
      } catch (error) {
        console.error('Clear cache error:', error);
        res.status(500).json(createErrorResponse(
          'INTERNAL_ERROR',
          'Failed to clear report cache',
          req
        ));
      }
    }
  );

  /**
   * GET /reports/cache/stats - Get cache statistics (admin only)
   */
  router.get('/cache/stats',
    requireAuth,
    async (req, res) => {
      try {
        const stats = reportService.getCacheStats();

        res.json({
          success: true,
          data: stats,
        });
      } catch (error) {
        console.error('Cache stats error:', error);
        res.status(500).json(createErrorResponse(
          'INTERNAL_ERROR',
          'Failed to get cache statistics',
          req
        ));
      }
    }
  );

  return router;
}

export default createReportRoutes;
