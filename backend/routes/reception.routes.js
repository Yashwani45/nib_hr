// backend/routes/reception.routes.js
const express = require('express');
const verifyJWT = require('../middleware/auth.middleware');
const auditLogger = require('../middleware/audit.middleware');
const { authorizeRole } = require('../middleware/role.middleware');
const receptionController = require('../controllers/operations/reception.controller');
const v2Controller = require('../controllers/operations/reception_enterprise_v2');
const moduleController = require('../controllers/operations/reception_module.controller');

const router = express.Router();

// Public / Kiosk verification route for visitor passes
router.get('/passes/verify/:token', receptionController.verifyVisitorPass);

// Authenticated routes
router.use(verifyJWT);

// Restrict reception management routes to Receptionist, Admin, SuperAdmin, HR, and Department Heads
const receptionRoles = ['Receptionist', 'Admin', 'SuperAdmin', 'HR', 'HRAdmin', 'Manager', 'DepartmentHead'];

// 1. Overview Analytics & Branches
router.get('/branches', authorizeRole(receptionRoles), receptionController.getReceptionBranches);
router.get('/overview', authorizeRole(receptionRoles), receptionController.getReceptionOverviewStats);

// 2. Visits Management (Enterprise Lifecycle)
router.get('/visits', authorizeRole(receptionRoles), v2Controller.getAllVisits);
router.get('/visits/currently-inside', authorizeRole(receptionRoles), v2Controller.getCurrentlyInsideVisits);
router.get('/visits/eligible-checkin', authorizeRole(receptionRoles), v2Controller.getEligibleCheckinVisits);
router.post('/visits', authorizeRole(receptionRoles), auditLogger('Create Visit'), v2Controller.startNewVisitForVisitor);
router.post('/visits/:id/check-in', authorizeRole(receptionRoles), auditLogger('Visit Check-In'), v2Controller.checkInVisitRecord);
router.post('/visits/:id/check-out', authorizeRole(receptionRoles), auditLogger('Visit Check-Out'), v2Controller.checkOutVisitRecord);

// 3. Visitors Profile Management
router.get('/visitors', authorizeRole(receptionRoles), receptionController.getVisitors);
router.get('/visitors/lookup/:mobile', authorizeRole(receptionRoles), receptionController.lookupRepeatVisitor);
router.get('/visitors/:id', authorizeRole(receptionRoles), v2Controller.getVisitorByIdWithHistory);
router.post('/visitors', authorizeRole(receptionRoles), auditLogger('Visitor Register'), v2Controller.registerEnterpriseVisitor);
router.put('/visitors/:id', authorizeRole(receptionRoles), auditLogger('Visitor Update'), receptionController.updateVisitor);
router.delete('/visitors/:id', authorizeRole(receptionRoles), auditLogger('Visitor Delete'), v2Controller.deleteVisitorRecord);
router.get('/visitors/:id/history', authorizeRole(receptionRoles), v2Controller.getAllVisits);
router.post('/visitors/:id/check-in', authorizeRole(receptionRoles), auditLogger('Visitor Check-In'), receptionController.checkInVisitor);
router.post('/visitors/:id/check-out', authorizeRole(receptionRoles), auditLogger('Visitor Check-Out'), receptionController.checkOutVisitor);
router.post('/visitors/:id/meeting-status', authorizeRole(receptionRoles), auditLogger('Visitor Meeting Status'), receptionController.updateMeetingStatus);
router.post('/visitors/:id/approve', auditLogger('Visitor Approval'), receptionController.approveVisitor);
router.post('/visitors/:id/reject', auditLogger('Visitor Rejection'), receptionController.rejectVisitor);
router.post('/visitors/:id/cancel', authorizeRole(receptionRoles), auditLogger('Visitor Cancel'), receptionController.cancelVisitor);

// 4. Visitor Passes
router.get('/passes', authorizeRole(receptionRoles), receptionController.getVisitorPasses);
router.post('/passes/generate', authorizeRole(receptionRoles), auditLogger('Generate Pass'), receptionController.generateVisitorPass);
router.post('/passes/:id/revoke', authorizeRole(receptionRoles), auditLogger('Revoke Pass'), receptionController.revokeVisitorPass);

// 5. Appointments Management
router.get('/appointments', authorizeRole(receptionRoles), receptionController.getAppointments);
router.post('/appointments', authorizeRole(receptionRoles), auditLogger('Create Appointment'), receptionController.createAppointment);
router.put('/appointments/:id/reschedule', authorizeRole(receptionRoles), auditLogger('Reschedule Appointment'), receptionController.rescheduleAppointment);
router.post('/appointments/:id/cancel', authorizeRole(receptionRoles), auditLogger('Cancel Appointment'), receptionController.cancelAppointment);
router.post('/appointments/:id/confirm', authorizeRole(receptionRoles), auditLogger('Confirm Appointment'), v2Controller.confirmAppointment);
router.post('/appointments/:id/no-show', authorizeRole(receptionRoles), auditLogger('Appointment No Show'), v2Controller.markAppointmentNoShow);
router.post('/appointments/:id/check-in', authorizeRole(receptionRoles), auditLogger('Appointment Check-In'), v2Controller.checkInAppointment);

// 6. Complete Analytics & Reports (8 Distinct Categories)
router.get('/analytics', authorizeRole(receptionRoles), receptionController.getDailyReportAnalytics);
router.get('/reports/daily', authorizeRole(receptionRoles), receptionController.getDailyReportAnalytics);
router.get('/reports/monthly', authorizeRole(receptionRoles), receptionController.getMonthlyReportAnalytics);
router.get('/reports/department', authorizeRole(receptionRoles), v2Controller.getDepartmentWiseReport);
router.get('/reports/employee', authorizeRole(receptionRoles), v2Controller.getEmployeeWiseReport);
router.get('/reports/category', authorizeRole(receptionRoles), v2Controller.getCategoryWiseReport);
router.get('/reports/checkin-checkout', authorizeRole(receptionRoles), v2Controller.getCheckinCheckoutReport);
router.get('/reports/pending-checkout', authorizeRole(receptionRoles), v2Controller.getPendingCheckoutReport);
router.get('/reports/appointments', authorizeRole(receptionRoles), v2Controller.getAppointmentAnalyticsReport);
router.get('/emergency-list', authorizeRole(receptionRoles), receptionController.getEmergencyEvacuationList);
router.get('/logs', authorizeRole(receptionRoles), receptionController.getVisitorAuditLogs);

// 7. Settings & Configurations CRUD
router.get('/settings/general', authorizeRole(receptionRoles), v2Controller.getPassSettings);
router.get('/settings/categories', authorizeRole(receptionRoles), v2Controller.getCategories);
router.post('/settings/categories', authorizeRole(['Receptionist', 'Admin', 'SuperAdmin']), auditLogger('Create Category'), v2Controller.createCategory);
router.put('/settings/categories/:id', authorizeRole(['Receptionist', 'Admin', 'SuperAdmin']), auditLogger('Update Category'), v2Controller.updateCategory);
router.delete('/settings/categories/:id', authorizeRole(['Receptionist', 'Admin', 'SuperAdmin']), auditLogger('Delete Category'), v2Controller.deleteCategory);
router.get('/settings/purposes', authorizeRole(receptionRoles), v2Controller.getPurposes);
router.post('/settings/purposes', authorizeRole(['Receptionist', 'Admin', 'SuperAdmin']), auditLogger('Create Purpose'), v2Controller.createPurpose);
router.put('/settings/purposes/:id', authorizeRole(['Receptionist', 'Admin', 'SuperAdmin']), auditLogger('Update Purpose'), v2Controller.updatePurpose);
router.delete('/settings/purposes/:id', authorizeRole(['Receptionist', 'Admin', 'SuperAdmin']), auditLogger('Delete Purpose'), v2Controller.deletePurpose);
router.get('/settings/pass', authorizeRole(receptionRoles), v2Controller.getPassSettings);
router.put('/settings/pass', authorizeRole(['Receptionist', 'Admin', 'SuperAdmin']), auditLogger('Update Pass Settings'), v2Controller.updatePassSettings);
router.get('/settings/notifications', authorizeRole(receptionRoles), v2Controller.getNotificationSettings);
router.put('/settings/notifications', authorizeRole(['Receptionist', 'Admin', 'SuperAdmin']), auditLogger('Update Notification Settings'), v2Controller.updateNotificationSettings);

// 8. Meeting Rooms & Bookings
router.get('/rooms', authorizeRole(receptionRoles), receptionController.getMeetingRooms);
router.post('/rooms', authorizeRole(['Receptionist', 'Admin', 'SuperAdmin']), auditLogger('Create Room'), receptionController.createMeetingRoom);
router.get('/meetings', authorizeRole(receptionRoles), receptionController.getMeetings);
router.post('/meetings', authorizeRole(receptionRoles), auditLogger('Schedule Meeting'), receptionController.scheduleMeeting);
router.post('/meetings/:id/cancel', authorizeRole(receptionRoles), auditLogger('Cancel Meeting'), receptionController.cancelMeeting);

// 9. Calls & Enquiries
router.get('/calls', authorizeRole(receptionRoles), receptionController.getCalls);
router.post('/calls', authorizeRole(receptionRoles), auditLogger('Log Call'), receptionController.logCall);
router.get('/enquiries', authorizeRole(receptionRoles), receptionController.getEnquiries);
router.post('/enquiries', authorizeRole(receptionRoles), auditLogger('Log Enquiry'), receptionController.createEnquiry);
router.post('/enquiries/:id/resolve', authorizeRole(receptionRoles), auditLogger('Resolve Enquiry'), receptionController.resolveEnquiry);

// 10. Courier Management
router.get('/couriers', authorizeRole(receptionRoles), receptionController.getCouriers);
router.post('/couriers', authorizeRole(receptionRoles), auditLogger('Receive Courier'), receptionController.receiveCourier);
router.post('/couriers/:id/handover', authorizeRole(receptionRoles), auditLogger('Handover Courier'), receptionController.handoverCourier);

// 11. Safe Public Directory
router.get('/directory', authorizeRole(receptionRoles), receptionController.getReceptionEmployeeDirectory);

// 12. Receptionist Module Extended Endpoints (Dashboard, Leads, Mails, HR Reports, Requests, Dept Updates)
router.get('/dashboard-summary', authorizeRole(receptionRoles), moduleController.getDashboardSummary);

router.get('/leads', authorizeRole(receptionRoles), moduleController.getLeads);
router.post('/leads', authorizeRole(receptionRoles), auditLogger('Create Lead'), moduleController.createLead);
router.put('/leads/:id', authorizeRole(receptionRoles), auditLogger('Update Lead'), moduleController.updateLead);
router.delete('/leads/:id', authorizeRole(receptionRoles), auditLogger('Delete Lead'), moduleController.deleteLead);

router.put('/meetings/:id', authorizeRole(receptionRoles), auditLogger('Update Meeting'), moduleController.updateMeeting);
router.patch('/meetings/:id/status', authorizeRole(receptionRoles), auditLogger('Update Meeting Status'), moduleController.updateMeetingStatusDirect);

router.get('/mails', authorizeRole(receptionRoles), moduleController.getMails);
router.post('/mails', authorizeRole(receptionRoles), auditLogger('Create Mail'), moduleController.createMail);
router.post('/mails/:id/send', authorizeRole(receptionRoles), auditLogger('Send Email'), moduleController.sendMailNow);
router.put('/mails/:id', authorizeRole(receptionRoles), auditLogger('Update Mail'), moduleController.updateMail);
router.delete('/mails/:id', authorizeRole(receptionRoles), auditLogger('Delete Mail'), moduleController.deleteMail);

router.put('/calls/:id', authorizeRole(receptionRoles), auditLogger('Update Call'), moduleController.updateCall);

router.get('/hr-reports', authorizeRole(receptionRoles), moduleController.getHrReports);

router.get('/requests/renewals', authorizeRole(receptionRoles), moduleController.getRenewals);
router.post('/requests/renewals', authorizeRole(receptionRoles), auditLogger('Create Renewal'), moduleController.createRenewal);
router.post('/requests/renewals/:id/forward', authorizeRole(receptionRoles), auditLogger('Forward Renewal'), moduleController.forwardRenewal);

router.get('/requests/claims', authorizeRole(receptionRoles), moduleController.getClaimRequests);
router.post('/requests/claims/:id/forward', authorizeRole(receptionRoles), auditLogger('Forward Claim'), moduleController.forwardClaimRequest);

router.get('/requests/tickets', authorizeRole(receptionRoles), moduleController.getTicketRequests);
router.post('/requests/tickets', authorizeRole(receptionRoles), auditLogger('Register Ticket'), moduleController.createTicketRequest);
router.post('/requests/tickets/:id/forward', authorizeRole(receptionRoles), auditLogger('Forward Ticket'), moduleController.forwardTicketRequest);

router.get('/department-updates', authorizeRole(receptionRoles), moduleController.getDepartmentUpdates);
router.post('/department-updates', authorizeRole(['Admin', 'SuperAdmin', 'HR', 'HRAdmin', 'DepartmentHead', 'Manager']), auditLogger('Create Dept Update'), moduleController.createDepartmentUpdate);

module.exports = router;
