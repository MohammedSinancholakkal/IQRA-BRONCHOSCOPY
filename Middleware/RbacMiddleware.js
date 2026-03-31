const User = require("../Models/UserSchema");
const Role = require("../Models/Role");
const Permission = require("../Models/Permission");

/**
 * RBAC Middleware to check if the user has the required permission
 * @param {String} requiredPermission - The name of the permission to check
 */
const checkPermission = (requiredPermission) => {
  return async (req, res, next) => {
    try {
      const userId = req.user.id; // From AuthMiddleware

      // 1. Fetch user with full role and permission data
      const user = await User.findById(userId)
        .populate({
          path: "role",
          populate: { path: "permissions" }
        })
        .populate("customPermissions");

      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // 2. Aggregate permissions from Role and Custom Overrides
      const rolePermissions = user.role?.permissions ? user.role.permissions.filter(p => p).map(p => p.name) : [];
      const customPermissions = user.customPermissions ? user.customPermissions.filter(p => p).map(p => p.name) : [];
      
      // Combine all permissions (Additive for now)
      const allPermissions = new Set([...rolePermissions, ...customPermissions]);

      // 3. Check if the required permission exists (Support case-insensitive Admin check)
      const isAdminByRole = user.role?.name?.toLowerCase() === "admin";
      if (allPermissions.has(requiredPermission) || isAdminByRole) {
        return next();
      }

      return res.status(403).json({ 
        message: "Forbidden: You do not have the required permission",
        required: requiredPermission
      });
    } catch (err) {
      console.error("RBAC Middleware Error:", err);
      res.status(500).json({ message: "Internal Server Error during authorization" });
    }
  };
};

module.exports = { checkPermission };
