import { Router } from 'express';
import {
  getHistoryClasses,
  getClassStudents,
  getStudentDays,
  getClassDay,
  previewClearSchoolHistory,
  clearSchoolHistory,
} from '../controllers/historyController.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { clearSchoolHistorySchema } from '../validators/clearHistoryValidators.js';

const router = Router();

// Express 4 me async errors ko catch karne ke liye wrapper
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const onlyPrincipal = (req, res, next) => {
  if (req.user?.role !== 'principal') {
    return res.status(403).json({ message: 'Access denied' });
  }
  next();
};

router.use(protect, onlyPrincipal);

router.get('/classes', wrap(getHistoryClasses));
router.get('/students', wrap(getClassStudents));
router.get('/student/:id', wrap(getStudentDays));
router.get('/day', wrap(getClassDay));
router.get('/clear-preview', wrap(previewClearSchoolHistory));
router.post('/clear', validate(clearSchoolHistorySchema), wrap(clearSchoolHistory));

export default router;