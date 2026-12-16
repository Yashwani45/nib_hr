// backend/routes/department_head.routes.js
const express = require('express');
const verifyJWT = require('../middleware/auth.middleware');
const auditLogger = require('../middleware/audit.middleware');
const { authorizeRole } = require('../middleware/role.middleware');
const deptCtrl = require('../controllers/department_head/department_head.controller');

const router = express.Router();

router.use(verifyJWT);

const allowedRoles = ['DepartmentHead', 'Manager', 'DepartmentHR', 'Admin', 'SuperAdmin'];

// 1. Dashboard & Overview
router.get('/overview', authorizeRole(allowedRoles), deptCtrl.getOverview);

// 2. Profile
router.get('/profile', authorizeRole(allowedRoles), deptCtrl.getProfile);
router.put('/profile', authorizeRole(allowedRoles), auditLogger('Update Dept Profile'), deptCtrl.updateProfile);

// 3. Performance (Goals, KPIs, Self Assessment, Reviews)
router.get('/performance', authorizeRole(allowedRoles), deptCtrl.getPerformance);
router.post('/goals', authorizeRole(allowedRoles), auditLogger('Create Dept Goal'), deptCtrl.createGoal);
router.post('/self-assessments', authorizeRole(allowedRoles), auditLogger('Submit Self Assessment'), deptCtrl.createSelfAssessment);
router.post('/reviews', authorizeRole(allowedRoles), auditLogger('Submit Employee Review'), deptCtrl.createReview);

// 4. Employee Management
router.get('/employees', authorizeRole(allowedRoles), deptCtrl.getEmployees);
router.post('/employees', authorizeRole(allowedRoles), auditLogger('Create Employee'), deptCtrl.createEmployee);
router.post('/assignments', authorizeRole(allowedRoles), auditLogger('Create Project Assignment'), deptCtrl.createAssignment);

// 4b. Department Assets
router.get('/assets', authorizeRole(allowedRoles), deptCtrl.getDepartmentAssets);
router.post('/assets', authorizeRole(allowedRoles), auditLogger('Create Department Asset'), deptCtrl.createDepartmentAsset);

// 5. Team & Tasks
router.get('/tasks', authorizeRole(allowedRoles), deptCtrl.getTasks);
router.post('/tasks', authorizeRole(allowedRoles), auditLogger('Create Task'), deptCtrl.createTask);
router.put('/tasks/:id', authorizeRole(allowedRoles), auditLogger('Update Task'), deptCtrl.updateTask);

// 6. Reports
router.get('/reports', authorizeRole(allowedRoles), deptCtrl.getReports);

// 7. Approvals
router.get('/approvals', authorizeRole(allowedRoles), deptCtrl.getApprovals);
router.post('/approvals/:type/:id', authorizeRole(allowedRoles), auditLogger('Action Approval'), deptCtrl.actionApproval);

// 8. Notifications & Announcements
router.get('/notifications', authorizeRole(allowedRoles), deptCtrl.getNotifications);
router.post('/announcements', authorizeRole(allowedRoles), auditLogger('Create Announcement'), deptCtrl.createAnnouncement);

// 9. Department Settings
router.get('/settings', authorizeRole(allowedRoles), deptCtrl.getSettings);
router.put('/settings', authorizeRole(allowedRoles), auditLogger('Update Dept Settings'), deptCtrl.updateSettings);
router.post('/settings/rules', authorizeRole(allowedRoles), auditLogger('Create Approval Rule'), deptCtrl.createApprovalRule);
router.delete('/settings/rules/:id', authorizeRole(allowedRoles), auditLogger('Delete Approval Rule'), deptCtrl.deleteApprovalRule);

module.exports = router;
