// backend/routes/table.routes.js
const express = require('express');
const {
  getTableData,
  createTableRecord,
  updateTableRecord,
  deleteTableRecord
} = require('../controllers/core/table.controller');
const verifyJWT = require('../middleware/auth.middleware');
const auditLogger = require('../middleware/audit.middleware');
const { authorizeTableAccess } = require('../middleware/table-access.middleware');

const router = express.Router();

// Require session JWT validation for all database table inspections
router.use(verifyJWT);


router.get('/:tableName', authorizeTableAccess, auditLogger('Database Table'), getTableData);
router.post('/:tableName', authorizeTableAccess, auditLogger('Database Table'), createTableRecord);
router.put('/:tableName/:id', authorizeTableAccess, auditLogger('Database Table'), updateTableRecord);
router.delete('/:tableName/:id', authorizeTableAccess, auditLogger('Database Table'), deleteTableRecord);

module.exports = router;
