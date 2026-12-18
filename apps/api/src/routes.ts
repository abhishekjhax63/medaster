import { Router } from 'express';
import { authRouter } from './modules/auth.js';
import { usersRouter } from './modules/users.js';
import { emergencyRouter } from './modules/emergency.js';
import { bloodbankRouter } from './modules/bloodbank.js';
import { hospitalsRouter } from './modules/hospitals.js';
import { aiRouter } from './modules/ai.js';
import { notificationsRouter } from './modules/notifications.js';
import { adminRouter } from './modules/admin.js';
import { locationsRouter } from './modules/locations.js';
import { documentsRouter } from './modules/documents.js';
import { platformRouter } from './modules/platform.js';
import { appointmentsRouter, doctorsRouter } from './modules/doctors.js';
import { diagnosticsRouter } from './modules/diagnostics.js';
import { familyRouter, healthIdRouter } from './modules/family.js';

/** Assemble the /api/v1 surface. */
export const apiRouter = Router();

apiRouter.use('/platform', platformRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/users', usersRouter);
apiRouter.use('/emergency', emergencyRouter);
apiRouter.use('/bloodbank', bloodbankRouter);
apiRouter.use('/hospitals', hospitalsRouter);
apiRouter.use('/ai', aiRouter);
apiRouter.use('/notifications', notificationsRouter);
apiRouter.use('/admin', adminRouter);
apiRouter.use('/locations', locationsRouter);
apiRouter.use('/documents', documentsRouter);
apiRouter.use('/doctors', doctorsRouter);
apiRouter.use('/appointments', appointmentsRouter);
apiRouter.use('/diagnostics', diagnosticsRouter);
apiRouter.use('/family', familyRouter);
apiRouter.use('/health-id', healthIdRouter);
