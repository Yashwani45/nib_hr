// backend/models/support/ticketMessage.model.js
const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/database');

const TicketMessage = sequelize.define('TicketMessage', {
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
  senderId: {
    type: DataTypes.CHAR(36),
    allowNull: false,
    field: 'sender_id',
  },
  senderName: {
    type: DataTypes.STRING(150),
    allowNull: false,
    field: 'sender_name',
  },
  senderEmail: {
    type: DataTypes.STRING(150),
    allowNull: true,
    field: 'sender_email',
  },
  senderRole: {
    type: DataTypes.STRING(100),
    allowNull: false,
    defaultValue: 'Employee',
    field: 'sender_role',
  },
  message: {
    type: DataTypes.TEXT('long'),
    allowNull: false,
  },
  isInternal: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    field: 'is_internal',
  },
  attachmentsJson: {
    type: DataTypes.TEXT('long'),
    allowNull: true,
    field: 'attachments_json',
  },
}, {
  tableName: 'ticket_messages',
  timestamps: true,
  updatedAt: false,
  underscored: true,
});

module.exports = TicketMessage;
