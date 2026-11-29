// backend/models/support/ticketAuditLog.model.js
const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/database');

const TicketAuditLog = sequelize.define('TicketAuditLog', {
  id: {
    type: DataTypes.CHAR(36),
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4,
  },
  ticketId: {
    type: DataTypes.CHAR(36),
    allowNull: false,
    field: 'ticket_id',
  },
  action: {
    type: DataTypes.STRING(100),
    allowNull: false,
  },
  actorId: {
    type: DataTypes.CHAR(36),
    allowNull: false,
    field: 'actor_id',
  },
  actorName: {
    type: DataTypes.STRING(150),
    allowNull: false,
    field: 'actor_name',
  },
  actorRole: {
    type: DataTypes.STRING(100),
    allowNull: true,
    field: 'actor_role',
  },
  oldValue: {
    type: DataTypes.TEXT,
    allowNull: true,
    field: 'old_value',
  },
  newValue: {
    type: DataTypes.TEXT,
    allowNull: true,
    field: 'new_value',
  },
  details: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
}, {
  tableName: 'ticket_audit_logs',
  timestamps: true,
  updatedAt: false,
  underscored: true,
});

module.exports = TicketAuditLog;
