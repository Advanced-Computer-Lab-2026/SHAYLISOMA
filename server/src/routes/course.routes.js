import { Router } from 'express';
import multer from 'multer';
import { AppError } from '../utils/AppError.js';
import { ROLES } from '../constants/enums.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createCourseSchema,
  listCoursesQuery,
  updateCourseSchema,
} from '../validators/course.validators.js';
import { idParamsSchema } from '../validators/common.validators.js';
import * as courseController from '../controllers/course.controller.js';

const router = Router();
router.use(requireAuth, requireRole(ROLES.ADMIN));

const uploadCsv = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 0 },
  fileFilter: (_req, file, callback) => {
    if (!file.originalname.toLowerCase().endsWith('.csv'))
      callback(new AppError(400, 'Upload a .csv file'));
    else callback(null, true);
  },
}).single('file');

// REQ-128
router.post(
  '/import',
  (req, res, next) => {
    uploadCsv(req, res, (error) => {
      if (error instanceof multer.MulterError) {
        return next(
          new AppError(
            400,
            error.code === 'LIMIT_FILE_SIZE'
              ? 'CSV files must be 2 MB or smaller'
              : 'Upload one CSV using the file field, with no extra fields',
          ),
        );
      }
      next(error);
    });
  },
  courseController.importCourses,
);

// REQ-19
router.get('/', validate(listCoursesQuery, 'query'), courseController.listCourses);
// REQ-19
router.get('/:id', validate(idParamsSchema, 'params'), courseController.getCourse);

// REQ-21
router.delete('/:id', validate(idParamsSchema, 'params'), courseController.deleteCourse);

// REQ-20
router.patch(
  '/:id',
  validate(idParamsSchema, 'params'),
  validate(updateCourseSchema),
  courseController.updateCourse,
);

// REQ-18
router.post('/', validate(createCourseSchema), courseController.createCourse);

export default router;
