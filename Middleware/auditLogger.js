const auditLogs = require('../Models/AuditLog');

const logAction = async (userId, action, module, details = {}) => {
    try {
        const newLog = new auditLogs({
            userId,
            action,
            module,
            details: {
                ...details,
                timestamp: new Date()
            }
        });
        await newLog.save();
    } catch (err) {
        console.error("Audit Log Error:", err);
    }
};

module.exports = logAction;
