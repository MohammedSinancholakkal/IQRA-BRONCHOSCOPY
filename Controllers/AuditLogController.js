const auditLogs = require("../Models/AuditLog");

// @desc Get all audit logs (filterable)
exports.getAuditLogs = async (req, res) => {
    try {
        const { user, action, startDate, endDate, module } = req.query;
        let query = {};

        if (user) query.userId = user;
        if (action) query.action = action;
        if (module) query.module = module;
        
        if (startDate || endDate) {
            query.timestamp = {};
            if (startDate) query.timestamp.$gte = new Date(startDate);
            if (endDate) query.timestamp.$lte = new Date(endDate);
        }

        const logs = await auditLogs.find(query)
            .populate('userId', 'name email')
            .sort({ timestamp: -1 })
            .limit(500); // Standard limit for performance

        res.status(200).json(logs);
    } catch (err) {
        console.error("Fetch Audit Logs Error:", err);
        res.status(500).json({ message: "Error fetching audit logs" });
    }
};

// @desc Log Page Visit
exports.logPageVisit = async (req, res) => {
    try {
        const { path } = req.body;
        if (!req.user || !path) return res.status(400).json({ message: "Missing path or user" });

        const auditLogger = require('../Middleware/auditLogger');
        await auditLogger(req.user.id, 'PAGE_VISIT', 'NAVIGATION', { path });

        res.status(200).json({ message: "Visit logged" });
    } catch (err) {
        res.status(500).json({ message: "Error logging visit" });
    }
};

// @desc Log Generic Event
exports.logEvent = async (req, res) => {
    try {
        const { action, module, details } = req.body;
        if (!req.user || !action || !module) return res.status(400).json({ message: "Missing data" });

        const auditLogger = require('../Middleware/auditLogger');
        await auditLogger(req.user.id, action, module, details);

        res.status(200).json({ message: "Event logged" });
    } catch (err) {
        res.status(500).json({ message: "Error logging event" });
    }
};
