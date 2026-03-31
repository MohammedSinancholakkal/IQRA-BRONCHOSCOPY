const express = require('express');
const router = express.Router();

// Controllers
const patientController = require('../Controllers/patientController');
const userController = require("../Controllers/UserController");
const roleController = require("../Controllers/RoleController");
const permissionController = require("../Controllers/PermissionController");
const auditLogController = require("../Controllers/AuditLogController");

// Middlewares
const authMiddleware = require("../Middleware/AuthMiddleware");
const { checkPermission } = require("../Middleware/RbacMiddleware");

// --- PUBLIC ROUTES ---
router.post("/login", userController.login);

// --- PROTECTED ROUTES (Requires Auth) ---
router.get("/me", authMiddleware, userController.getUser);
router.post("/reset-password", authMiddleware, userController.resetPassword);

// --- ADMIN & MANAGEMENT ROUTES (Requires Auth + Permissions) ---

// User Management
router.get("/admin/users", authMiddleware, checkPermission("can_view_users"), userController.getUsers);
router.post("/admin/users", authMiddleware, checkPermission("can_add_user"), userController.createUser);
router.put("/admin/users/:id", authMiddleware, checkPermission("can_update_user"), userController.updateUser);
router.delete("/admin/users/:id", authMiddleware, checkPermission("can_delete_user"), userController.deleteUser);

// Role & Permission Management
router.get("/admin/roles", authMiddleware, checkPermission("can_view_roles"), roleController.getRoles);
router.post("/admin/roles", authMiddleware, checkPermission("can_add_role"), roleController.createRole);
router.put("/admin/roles/:id", authMiddleware, checkPermission("can_update_role"), roleController.updateRole);
router.delete("/admin/roles/:id", authMiddleware, checkPermission("can_delete_role"), roleController.deleteRole);

router.get("/admin/permissions", authMiddleware, checkPermission("can_view_roles"), permissionController.getPermissions);

// Audit Logging
router.get("/admin/audit-logs", authMiddleware, checkPermission("can_view_audit_logs"), auditLogController.getAuditLogs);
router.post("/admin/audit-logs/visit", authMiddleware, auditLogController.logPageVisit);
router.post("/admin/audit-logs/event", authMiddleware, auditLogController.logEvent);
router.post("/logout", authMiddleware, userController.logout);

// --- CLINICAL / PATIENT ROUTES ---
router.post('/AddBrongo', authMiddleware, checkPermission("can_add_brongo"), patientController.AddBrongo);
router.get('/getBrongo', authMiddleware, patientController.getBrongoDetails); // Generally viewable
router.put('/updateBrongo/:id', authMiddleware, checkPermission("can_update_brongo"), patientController.updateBrongoDetails);
router.delete('/deleteBrongo/:id', authMiddleware, checkPermission("can_delete_brongo"), patientController.deleteBrongoDetails);

module.exports = router;