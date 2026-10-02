import * as courseService from '../services/course.service.js';
import * as courseImportService from '../services/courseImport.service.js';
import { AppError } from '../utils/AppError.js';

export async function importCourses(req, res) {
  if (!req.file) throw new AppError(400, 'Choose a CSV file to import');
  const result = await courseImportService.importCourses(req.file.buffer);
  res.json({ data: result, message: 'Course import completed' });
}

export async function deleteCourse(req, res) {
  const course = await courseService.deleteCourse(req.valid.params.id);
  res.json({ data: course, message: 'Course deleted' });
}

export async function listCourses(req, res) {
  res.json(await courseService.listCourses(req.valid.query));
}

export async function getCourse(req, res) {
  res.json({ data: await courseService.getCourse(req.valid.params.id) });
}

export async function createCourse(req, res) {
  const course = await courseService.createCourse(req.body);
  res.status(201).json({ data: course, message: 'Course created' });
}

export async function updateCourse(req, res) {
  const course = await courseService.updateCourse(req.valid.params.id, req.body);
  res.json({ data: course, message: 'Course updated' });
}
