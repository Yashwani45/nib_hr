// backend/services/core/designation.service.js
const designationRepository = require('../../repositories/core/designation.repository');
const auditLogService = require('./auditLog.service');
const ApiError = require('../../utils/apiError');
const { QueryTypes } = require('sequelize');

class DesignationService {
  _extractReqInfo(currentUser, reqInfo = {}) {
    return {
      userId: currentUser?.id || currentUser?.userId,
      username: currentUser?.email || currentUser?.username || 'Admin',
      roleName: currentUser?.role || 'Admin',
      ipAddress: reqInfo.ipAddress || reqInfo.ip || '::1',
      userAgent: reqInfo.userAgent || 'Web Console'
    };
  }

  async getAll(queryParams = {}, currentUser = null, tenantDb = null) {
    const { sequelize, tenantStorage } = require('../../config/database');
    const activeDb = tenantDb || tenantStorage.getStore() || sequelize;

    let whereClauses = ['1=1'];
    const replacements = {};

    if (queryParams.search && queryParams.search.trim() !== '') {
      whereClauses.push('(dg.desig_code LIKE :search OR dg.desig_name LIKE :search OR dg.description LIKE :search)');
      replacements.search = `%${queryParams.search.trim()}%`;
    }

    if (queryParams.departmentId && String(queryParams.departmentId).toUpperCase() !== 'ALL') {
      whereClauses.push('(dg.department_id = :deptId OR dg.department = :deptId)');
      replacements.deptId = queryParams.departmentId;
    }

    if (queryParams.status && String(queryParams.status).toUpperCase() !== 'ALL') {
      whereClauses.push('dg.status = :status');
      replacements.status = queryParams.status;
    }

    try {
      const rows = await activeDb.query(`
        SELECT dg.*,
               d.dept_name as department_name,
               (SELECT COUNT(*) FROM employees emp WHERE emp.designation_id = dg.id OR LOWER(emp.designation) = LOWER(dg.desig_name)) as employee_count
        FROM designations dg
        LEFT JOIN departments d ON dg.department_id = d.id
        WHERE ${whereClauses.join(' AND ')}
        ORDER BY dg.created_at DESC
      `, { replacements, type: QueryTypes.SELECT });

      return (rows || []).map(r => ({
        id: r.id,
        desigCode: r.desig_code || r.desigCode,
        desigName: r.desig_name || r.desigName,
        departmentId: r.department_id,
        department: r.department_name || r.department || '',
        grade: r.grade,
        jobLevel: r.job_level || r.jobLevel || 'Mid',
        reportingTo: r.reporting_to || r.reportingTo || '',
        description: r.description || '',
        status: r.status || 'Active',
        employeeCount: Number(r.employee_count || 0),
        createdAt: r.created_at,
        updatedAt: r.updated_at
      }));
    } catch (err) {
      return await designationRepository.findAll({
        order: [['created_at', 'DESC']]
      });
    }
  }

  async getById(id) {
    const item = await designationRepository.findById(id);
    if (!item) throw new ApiError(404, 'Designation record not found.');
    return item;
  }

  async create(data, currentUser, reqInfo = {}, tenantDb = null) {
    const { sequelize, tenantStorage } = require('../../config/database');
    const activeDb = tenantDb || tenantStorage.getStore() || sequelize;

    const cleanCode = String(data.desigCode || data.desig_code || '').trim().toUpperCase();
    if (!cleanCode) {
      throw new ApiError(400, 'Designation Code is required.');
    }

    // Check unique code
    const [existing] = await activeDb.query(
      "SELECT id FROM designations WHERE desig_code = :code OR desigCode = :code LIMIT 1",
      { replacements: { code: cleanCode }, type: QueryTypes.SELECT }
    ).catch(() => [null]);

    if (existing) {
      throw new ApiError(400, `Designation Code '${cleanCode}' already exists.`);
    }

    const payload = {
      ...data,
      desigCode: cleanCode,
      desig_code: cleanCode,
      desigName: data.desigName || data.desig_name,
      desig_name: data.desigName || data.desig_name,
      departmentId: data.departmentId || data.department_id || null,
      department_id: data.departmentId || data.department_id || null,
      jobLevel: data.jobLevel || data.job_level || 'Mid',
      job_level: data.jobLevel || data.job_level || 'Mid',
      reportingTo: data.reportingTo || data.reporting_to || '',
      reporting_to: data.reportingTo || data.reporting_to || '',
      status: data.status || 'Active',
      created_by: currentUser?.email || 'Admin'
    };

    const item = await designationRepository.create(payload);
    
    // Audit logging
    const userInfo = this._extractReqInfo(currentUser, reqInfo);
    auditLogService.logAction({
      userId: userInfo.userId,
      username: userInfo.username,
      roleName: userInfo.roleName,
      action: 'CREATE_DESIGNATION',
      module: 'DesignationMaster',
      resourceId: item.id,
      details: { desigCode: item.desigCode, desigName: item.desigName },
      ipAddress: userInfo.ipAddress,
      userAgent: userInfo.userAgent
    });

    return item;
  }

  async update(id, data, currentUser, reqInfo = {}) {
    const item = await designationRepository.update(id, data);
    if (!item) throw new ApiError(404, 'Designation record not found.');

    const userInfo = this._extractReqInfo(currentUser, reqInfo);
    auditLogService.logAction({
      userId: userInfo.userId,
      username: userInfo.username,
      roleName: userInfo.roleName,
      action: 'UPDATE_DESIGNATION',
      module: 'DesignationMaster',
      resourceId: item.id,
      details: data,
      ipAddress: userInfo.ipAddress,
      userAgent: userInfo.userAgent
    });

    return item;
  }

  async toggleStatus(id, status, currentUser, reqInfo = {}) {
    const item = await designationRepository.update(id, { status });
    if (!item) throw new ApiError(404, 'Designation record not found.');
    return item;
  }

  async delete(id, currentUser, reqInfo = {}) {
    const success = await designationRepository.delete(id);
    if (!success) throw new ApiError(404, 'Designation record not found.');
    return true;
  }
}

module.exports = new DesignationService();
