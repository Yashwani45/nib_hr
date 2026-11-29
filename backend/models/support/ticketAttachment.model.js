// backend/models/support/ticketAttachment.model.js
const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/database');

const TicketAttachment = sequelize.define('TicketAttachment', {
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
  messageId: {
    type: DataTypes.CHAR(36),
    allowNull: true,
    field: 'message_id',
  },
  fileName: {
    type: DataTypes.STRING(255),
    allowNull: false,
    field: 'file_name',
  },
  fileUrl: {
    type: DataTypes.TEXT,
    allowNull: false,
    field: 'file_url',
  },
  fileType: {
    type: DataTypes.STRING(100),
    allowNull: true,
    field: 'file_type',
  },
  fileSize: {
    type: DataTypes.STRING(50),
    allowNull: true,
    field: 'file_size',
  },
  uploadedById: {
    type: DataTypes.CHAR(36),
    allowNull: false,
    field: 'uploaded_by_id',
  },
  uploadedByName: {
    type: DataTypes.STRING(150),
    allowNull: true,
    field: 'uploaded_by_name',
  },
}, {
  tableName: 'ticket_attachments',
  timestamps: true,
  updatedAt: false,
  underscored: true,
});

module.exports = TicketAttachment;
