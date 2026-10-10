import * as academicTermService from '../services/academicTerm.service.js';

export async function listAcademicTerms(req, res) {
  res.json(await academicTermService.listAcademicTerms(req.valid.query));
}

export async function createAcademicTerm(req, res) {
  const term = await academicTermService.createAcademicTerm(req.body);
  res.status(201).json({ data: term, message: 'Academic term created' });
}

export async function setCurrentAcademicTerm(req, res) {
  const term = await academicTermService.setCurrentAcademicTerm(req.valid.params.id);
  res.json({ data: term, message: `${term.name} is now the current term` });
}

export async function updateAcademicTerm(req, res) {
  const term = await academicTermService.updateAcademicTerm(req.valid.params.id, req.body);
  res.json({ data: term, message: 'Academic term updated' });
}
