const Role = require("../Models/Role");
const Permission = require("../Models/Permission");
const logAction = require("../Middleware/auditLogger");

// @desc Get all roles with permissions
exports.getRoles = async (req, res) => {
  try {
    const roles = await Role.find({ 
      name: { $nin: ["SuperAdmin", "Admin", "admin"] } 
    }).populate("permissions");
    res.json(roles);
  } catch (err) {
    console.error("GetRoles Error:", err);
    res.status(500).json({ message: "Error fetching roles" });
  }
};

// @desc Create new Role
exports.createRole = async (req, res) => {
  try {
    const { name, permissions, description } = req.body;
    
    const roleExists = await Role.findOne({ name });
    if (roleExists) return res.status(400).json({ message: "Role already exists" });

    const newRole = new Role({ name, permissions, description });
    await newRole.save();

    // Log Audit
    if (req.user) {
        await logAction(req.user.id, 'CREATE', 'ROLE_MANAGEMENT', { 
            roleName: name, 
            details: `Created new role: ${name}` 
        });
    }

    res.status(201).json(newRole);
  } catch (err) {
    res.status(500).json({ message: "Error creating role" });
  }
};

// @desc Update Role permissions
exports.updateRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, permissions, description } = req.body;

    const oldRole = await Role.findById(id).populate('permissions', 'name');
    if (!oldRole) return res.status(404).json({ message: "Role not found" });

    const role = await Role.findByIdAndUpdate(
      id, 
      { name, permissions, description }, 
      { new: true }
    ).populate('permissions', 'name');
    
    // Log Audit (Field Comparison)
    if (req.user && role) {
        const changes = [];
        if (oldRole.name !== role.name) changes.push(`name: "${oldRole.name}" -> "${role.name}"`);
        if (oldRole.description !== role.description) changes.push(`description: "${oldRole.description}" -> "${role.description}"`);
        
        const oldPerms = oldRole.permissions.map(p => p.name).sort().join(", ");
        const newPerms = role.permissions.map(p => p.name).sort().join(", ");
        if (oldPerms !== newPerms) changes.push(`permissions: [${oldPerms}] -> [${newPerms}]`);

        if (changes.length > 0) {
            await logAction(req.user.id, 'UPDATE', 'ROLE_MANAGEMENT', { 
                roleName: role.name, 
                details: changes.join(" | ") 
            });
        }
    }

    res.json(role);
  } catch (err) {
    res.status(500).json({ message: "Error updating role" });
  }
};

// @desc Delete Role
exports.deleteRole = async (req, res) => {
  try {
    const role = await Role.findByIdAndDelete(req.params.id);
    if (!role) return res.status(404).json({ message: "Role not found" });

    // Log Audit
    if (req.user) {
        await logAction(req.user.id, 'DELETE', 'ROLE_MANAGEMENT', { 
            roleName: role.name, 
            details: `Permanent deletion of role: ${role.name}` 
        });
    }

    res.json({ message: "Role deleted successfully" });
  } catch (err) {
    res.status(500).json({ message: "Error deleting role" });
  }
};
