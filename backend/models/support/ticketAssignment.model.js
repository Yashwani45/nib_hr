// backend/models/support/ticketAssignment.model.js
const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/database');

const TicketAssignment = sequelize.define('TicketAssignment', {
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
  assignedById: {
    type: DataTypes.CHAR(36),
    allowNull: true,
    field: 'assigned_by_id',
  },
  assignedByName: {
    type: DataTypes.STRING(150),
    allowNull: true,
    field: 'assigned_by_name',
  },
  assignedToId: {
    type: DataTypes.CHAR(36),
    allowNull: false,
    field: 'assigned_to_id',
  },
  assignedToName: {
    type: DataTypes.STRING(150),
    allowNull: false,
    field: 'assigned_to_name',
  },
  assignedToRole: {
    type: DataTypes.STRING(100),
    allowNull: true,
    field: 'assigned_to_role',
  },
  hierarchyLevel: {
    type: DataTypes.INTEGER,
    defaultValue: 1,
    field: 'hierarchy_level',
  },
  reason: {
    type: DataTypes.STRING(255),
    allowNull: true,
  },
}, {
  tableName: 'ticket_assignments',
  timestamps: true,
  updatedAt: false,
  underscored: true,
});

module.exports = TicketAssignment;
