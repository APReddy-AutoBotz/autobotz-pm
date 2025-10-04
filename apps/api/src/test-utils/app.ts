import express from 'express';
import cors from 'cors';
import pmRoutes from '../pm/routes';

export function createTestApp() {
  const app = express();
  
  app.use(cors());
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  
  // Add request context for tests
  app.use((req, res, next) => {
    req.headers['x-request-id'] = 'test-request-id';
    next();
  });
  
  app.use('/pm', pmRoutes);
  
  return app;
}
