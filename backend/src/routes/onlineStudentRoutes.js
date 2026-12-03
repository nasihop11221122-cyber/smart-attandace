import { Router } from 'express';
import {
  getOnlineStudents,
  createOnlineStudent,
  bulkCreateOnlineStudents,
  updateOnlineStudent,
  deleteOnlineStudent,
  getDeviceChanges,
  decideDeviceChange,
  getStudentAttendance,
  graduateClass,
  getGraduatedStudents,
  deleteGraduatedStudent,
  bulkDeleteGraduatedStudents,
} from '../controllers/onlineStudentController.js';
import { markStudentPresent } from '../controllers/attendanceCorrectionController.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  onlineStudentSchema,
  onlineStudentUpdateSchema,
  bulkOnlineStudentSchema,
} from '../validators/onlineStudentValidators.js';
import { bulkDeleteGraduatedSchema } from '../validators/graduatedValidators.js';
import { deviceChangeDecisionSchema } from '../validators/deviceValidators.js';
import { markPresentSchema } from '../validators/correctionValidators.js';

const router = Router();

// Express 4 me async errors ko catch karne ke liye wrapper
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const onlyAdmin = (req, res, next) => {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ message: 'Access denied' });
  }
  next();
};

router.use(protect, onlyAdmin);

router.get('/', wrap(getOnlineStudents));
router.post('/', validate(onlineStudentSchema), wrap(createOnlineStudent));
router.post('/bulk', validate(bulkOnlineStudentSchema), wrap(bulkCreateOnlineStudents));

// Graduated / Pass-out students & Graduation action
router.get('/graduated', wrap(getGraduatedStudents));
router.post('/graduated/delete', validate(bulkDeleteGraduatedSchema), wrap(bulkDeleteGraduatedStudents));
router.delete('/graduated/:id', wrap(deleteGraduatedStudent));
router.post('/graduate', wrap(graduateClass));

// Phone change requests (these paths are before '/:id' on purpose)
router.get('/device-changes', wrap(getDeviceChanges));
router.patch('/device-changes/:id', validate(deviceChangeDecisionSchema), wrap(decideDeviceChange));

// Attendance of one student
router.get('/:id/attendance', wrap(getStudentAttendance));
router.post('/:id/attendance', validate(markPresentSchema), wrap(markStudentPresent));

router.patch('/:id', validate(onlineStudentUpdateSchema), wrap(updateOnlineStudent));
router.delete('/:id', wrap(deleteOnlineStudent));

export default router;