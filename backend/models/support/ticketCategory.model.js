// backend/models/support/ticketCategory.model.js
const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/database');

const TicketCategory = sequelize.define('TicketCategory', {
  id: {
    type: DataTypes.CHAR(36),
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4,
  },
  name: {
    type: DataTypes.STRING(100),
    allowNull: false,
  },
  code: {
    type: DataTypes.STRING(50),
    allowNull: false,
    unique: true,
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  defaultPriority: {
    type: DataTypes.STRING(20),
    defaultValue: 'Medium',
    field: 'default_priority',
  },
  slaHours: {
    type: DataTypes.INTEGER,
    defaultValue: 24,
    field: 'sla_hours',
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    field: 'is_active',
  },
}, {
  tableName: 'ticket_categories',
  timestamps: true,
  underscored: true,
});

module.exports = TicketCategory;
