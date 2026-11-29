// backend/routes/support.routes.js
const express = require('express');
const verifyJWT = require('../middleware/auth.middleware');
const upload = require('../middleware/upload.middleware');
const {
  previewHierarchy,
  createTicket,
  getTickets,
  getTicketById,
  addMessage,
  updateStatus,
  escalateTicket,
  getCategories,
  getStats,
  submitApproval,
} = require('../controllers/support/hierarchyTicket.controller');

const router = express.Router();

// All support routes require valid authentication
router.use(verifyJWT);

// Ticket Hierarchy Management Routes
router.get('/tickets/hierarchy/preview', previewHierarchy);
router.get('/tickets/categories', getCategories);
router.get('/tickets/stats', getStats);

router.post('/tickets', upload.array('attachments', 5), createTicket);
router.get('/tickets', getTickets);
router.get('/tickets/:id', getTicketById);
router.post('/tickets/:id/messages', upload.array('attachments', 5), addMessage);
router.put('/tickets/:id/status', updateStatus);
router.post('/tickets/:id/approve', submitApproval);
router.post('/tickets/:id/escalate', escalateTicket);

// Backwards-compatibility aliases
router.put('/tickets/:id/resolve', (req, res, next) => {
  req.body.status = 'Resolved';
  req.body.notes = req.body.resolutionDetails || req.body.notes;
  updateStatus(req, res, next);
});

module.exports = router;
