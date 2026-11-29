// backend/models/support/ticketEscalation.model.js
const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/database');

const TicketEscalation = sequelize.define('TicketEscalation', {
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
  escalatedById: {
    type: DataTypes.CHAR(36),
    allowNull: false,
    field: 'escalated_by_id',
  },
  escalatedByName: {
    type: DataTypes.STRING(150),
    allowNull: false,
    field: 'escalated_by_name',
  },
  escalatedFromId: {
    type: DataTypes.CHAR(36),
    allowNull: true,
    field: 'escalated_from_id',
  },
  escalatedFromName: {
    type: DataTypes.STRING(150),
    allowNull: true,
    field: 'escalated_from_name',
  },
  escalatedToId: {
    type: DataTypes.CHAR(36),
    allowNull: false,
    field: 'escalated_to_id',
  },
  escalatedToName: {
    type: DataTypes.STRING(150),
    allowNull: false,
    field: 'escalated_to_name',
  },
  escalatedToRole: {
    type: DataTypes.STRING(100),
    allowNull: false,
    field: 'escalated_to_role',
  },
  hierarchyStep: {
    type: DataTypes.STRING(150),
    allowNull: false,
    field: 'hierarchy_step',
  },
  reason: {
    type: DataTypes.TEXT('long'),
    allowNull: false,
  },
}, {
  tableName: 'ticket_escalations',
  timestamps: true,
  updatedAt: false,
  underscored: true,
});

module.exports = TicketEscalation;
