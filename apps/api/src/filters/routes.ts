import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { requireAuth, requireOrgAccess } from '../auth/middleware';
import { FilterService } from './service';
import {
  TaskFilterQuerySchema,
  CreateSavedViewSchema,
  UpdateSavedViewSchema,
  SavedViewParamsSchema,
  SavedViewQuerySchema,
} from './validation';

export function createFilterRoutes(prisma: PrismaClient): Router {
  const router = Router();
  const filterService = new FilterService(prisma);

  // Apply middleware
  router.use(requireAuth);
  router.use(requireOrgAccess);

  // Filter tasks
  router.get('/tasks', async (req, res, next) => {
    try {
      const filters = TaskFilterQuerySchema.parse(req.query);
      const result = await filterService.filterTasks(req.user!.orgId, filters);
      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  // Get saved views
  router.get('/views', async (req, res, next) => {
    try {
      const query = SavedViewQuerySchema.parse(req.query);
      const views = await filterService.getSavedViews(
        req.user!.orgId,
        req.user!.userId,
        query.includeShared
      );
      res.json({ views });
    } catch (error) {
      next(error);
    }
  });

  // Create saved view
  router.post('/views', async (req, res, next) => {
    try {
      const data = CreateSavedViewSchema.parse(req.body);
      const view = await filterService.createSavedView(req.user!.orgId, req.user!.userId, data);
      res.status(201).json(view);
    } catch (error) {
      next(error);
    }
  });

  // Get specific saved view
  router.get('/views/:id', async (req, res, next) => {
    try {
      const { id } = SavedViewParamsSchema.parse(req.params);
      const view = await filterService.getSavedView(req.user!.orgId, req.user!.userId, id);
      res.json(view);
    } catch (error) {
      next(error);
    }
  });

  // Update saved view
  router.put('/views/:id', async (req, res, next) => {
    try {
      const { id } = SavedViewParamsSchema.parse(req.params);
      const data = UpdateSavedViewSchema.parse(req.body);
      const view = await filterService.updateSavedView(req.user!.orgId, req.user!.userId, id, data);
      res.json(view);
    } catch (error) {
      next(error);
    }
  });

  // Delete saved view
  router.delete('/views/:id', async (req, res, next) => {
    try {
      const { id } = SavedViewParamsSchema.parse(req.params);
      await filterService.deleteSavedView(req.user!.orgId, req.user!.userId, id);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  });

  // Apply saved view (get filtered tasks using saved view)
  router.get('/views/:id/tasks', async (req, res, next) => {
    try {
      const { id } = SavedViewParamsSchema.parse(req.params);
      const additionalFilters = TaskFilterQuerySchema.partial().parse(req.query);
      const result = await filterService.applySavedView(
        req.user!.orgId,
        req.user!.userId,
        id,
        additionalFilters
      );
      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
