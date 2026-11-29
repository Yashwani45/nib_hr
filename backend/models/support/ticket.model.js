// backend/models/support/ticket.model.js
const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/database');

const Ticket = sequelize.define('Ticket', {
  id: {
    type: DataTypes.CHAR(36),
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4,
  },
  ticketNumber: {
    type: DataTypes.STRING(50),
    allowNull: false,
    unique: true,
    field: 'ticket_number',
  },
  subject: {
    type: DataTypes.STRING(255),
    allowNull: false,
  },
  category: {
    type: DataTypes.STRING(100),
    allowNull: false,
  },
  categoryId: {
    type: DataTypes.CHAR(36),
    allowNull: true,
    field: 'category_id',
  },
  description: {
    type: DataTypes.TEXT('long'),
    allowNull: false,
  },
  priority: {
    type: DataTypes.ENUM('Low', 'Medium', 'High', 'Critical'),
    defaultValue: 'Medium',
  },
  status: {
    type: DataTypes.ENUM('Open', 'Assigned', 'In Progress', 'Waiting for Response', 'Escalated', 'Resolved', 'Closed', 'Reopened'),
    defaultValue: 'Open',
  },
  raisedById: {
    type: DataTypes.CHAR(36),
    allowNull: false,
    field: 'raised_by_id',
  },
  raisedByName: {
    type: DataTypes.STRING(150),
    allowNull: false,
    field: 'raised_by_name',
  },
  raisedByEmail: {
    type: DataTypes.STRING(150),
    allowNull: true,
    field: 'raised_by_email',
  },
  raisedByDept: {
    type: DataTypes.STRING(150),
    allowNull: true,
    field: 'raised_by_dept',
  },
  raisedByRole: {
    type: DataTypes.STRING(100),
    allowNull: true,
    field: 'raised_by_role',
  },
  assignedToId: {
    type: DataTypes.CHAR(36),
    allowNull: true,
    field: 'assigned_to_id',
  },
  assignedToName: {
    type: DataTypes.STRING(150),
    allowNull: true,
    field: 'assigned_to_name',
  },
  assignedToEmail: {
    type: DataTypes.STRING(150),
    allowNull: true,
    field: 'assigned_to_email',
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
  hierarchyStep: {
    type: DataTypes.STRING(150),
    allowNull: true,
    field: 'hierarchy_step',
  },
  resolutionNotes: {
    type: DataTypes.TEXT('long'),
    allowNull: true,
    field: 'resolution_notes',
  },
  resolvedAt: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'resolved_at',
  },
  resolvedById: {
    type: DataTypes.CHAR(36),
    allowNull: true,
    field: 'resolved_by_id',
  },
  resolvedByName: {
    type: DataTypes.STRING(150),
    allowNull: true,
    field: 'resolved_by_name',
  },
  closedAt: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'closed_at',
  },
  closedById: {
    type: DataTypes.CHAR(36),
    allowNull: true,
    field: 'closed_by_id',
  },
  closedByName: {
    type: DataTypes.STRING(150),
    allowNull: true,
    field: 'closed_by_name',
  },
  reopenedAt: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'reopened_at',
  },
  reopenedById: {
    type: DataTypes.CHAR(36),
    allowNull: true,
    field: 'reopened_by_id',
  },
  reopenedReason: {
    type: DataTypes.TEXT,
    allowNull: true,
    field: 'reopened_reason',
  },
  attachmentsJson: {
    type: DataTypes.TEXT('long'),
    allowNull: true,
    field: 'attachments_json',
  },
  createdAt: {
    type: DataTypes.DATE,
    field: 'created_at',
  },
  updatedAt: {
    type: DataTypes.DATE,
    field: 'updated_at',
  },
  deletedAt: {
    type: DataTypes.DATE,
    field: 'deleted_at',
  },
}, {
  tableName: 'tickets',
  timestamps: true,
  paranoid: true,
  underscored: true,
});

module.exports = Ticket;
