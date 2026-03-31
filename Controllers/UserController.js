const User = require("../Models/UserSchema");
const Role = require("../Models/Role");
const Permission = require("../Models/Permission");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const logAction = require("../Middleware/auditLogger");

// @desc Login User/Admin
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // 1. Check if user exists (excluding soft-deleted)
    const existingUser = await User.findOne({ email, isDeleted: false })
      .populate({
        path: "role",
        populate: { path: "permissions" }
      })
      .populate("customPermissions");

    if (!existingUser) {
      return res.status(401).json({ message: "Invalid Email/Password" });
    }

    if (existingUser.status === "inactive") {
      return res.status(403).json({ message: "Your account is deactivated. Contact Admin." });
    }

    // 2. Check password
    const isMatch = await bcrypt.compare(password, existingUser.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid Email/Password" });
    }

    // 3. Aggregate Permissions
    const rolePermissions = existingUser.role?.permissions ? existingUser.role.permissions.filter(p => p).map(p => p.name) : [];
    const customPermissions = existingUser.customPermissions ? existingUser.customPermissions.filter(p => p).map(p => p.name) : [];
    const permissions = [...new Set([...rolePermissions, ...customPermissions])];

    // 4. Sign JWT
    const token = jwt.sign(
      { 
        id: existingUser._id, 
        role: existingUser.role?.name,
        permissions: permissions 
      },
      process.env.JWT_SECRET,
      { expiresIn: "24h" }
    );

    // 5. Log Action
    await logAction(existingUser._id, 'LOGIN', 'AUTHENTICATION', { ip: req.ip, userAgent: req.get('User-Agent') });

    res.json({
      token,
      user: {
        id: existingUser._id,
        name: existingUser.name,
        email: existingUser.email,
        role: existingUser.role?.name,
        permissions: permissions
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// @desc Get current user details
exports.getUser = async (req, res) => {
  try {
    const userId = req.user.id;
    const currentUser = await User.findById(userId)
      .select("-password")
      .populate({
        path: "role",
        populate: { path: "permissions" }
      })
      .populate("customPermissions");

    if (!currentUser) {
      return res.status(404).json({ message: "User not found" });
    }

    const rolePermissions = currentUser.role?.permissions ? currentUser.role.permissions.filter(p => p).map(p => p.name) : [];
    const customPermissions = currentUser.customPermissions ? currentUser.customPermissions.filter(p => p).map(p => p.name) : [];
    const permissions = [...new Set([...rolePermissions, ...customPermissions])];

    res.json({
      id: currentUser._id,
      name: currentUser.name,
      email: currentUser.email,
      role: currentUser.role ? (typeof currentUser.role === 'string' ? currentUser.role : currentUser.role.name) : "guest",
      permissions: permissions,
      status: currentUser.status
    });
  } catch (err) {
    console.error("GetUser Error:", err);
    res.status(401).json({ message: "Invalid session" });
  }
};

// --- ADMIN CONTROLLED METHODS ---

// @desc Get all users (searchable & paginated)
exports.getUsers = async (req, res) => {
   try {
     const { search, page = 1, limit = 10 } = req.query;
     
     // 1. Find the Admin role ID to exclude it (Support case-insensitive Admin check)
     const adminRole = await Role.findOne({ name: { $in: ["Admin", "admin"] } });
     const query = { isDeleted: false, email: { $ne: "admin@iqra.com" } };
 
     if (adminRole) {
       query.role = { $ne: adminRole._id };
     }
 
     if (search) {
       query.$and = [
         { email: { $ne: "admin@iqra.com" } },
         {
           $or: [
             { name: { $regex: search, $options: "i" } },
             { email: { $regex: search, $options: "i" } }
           ]
         }
       ];
       if (adminRole) {
         query.$and.push({ role: { $ne: adminRole._id } });
       }
     }
 
     const total = await User.countDocuments(query);
     const users = await User.find(query)
       .select("-password")
       .populate("role", "name")
       .limit(limit * 1)
       .skip((page - 1) * limit)
       .sort({ createdAt: -1 });
 
     res.json({
       users,
       totalPages: Math.ceil(total / limit),
       currentPage: Number(page),
       totalUsers: total
     });
   } catch (err) {
     res.status(500).json({ message: "Error fetching users" });
   }
 };
 
 // @desc Create User (Admin Only)
 exports.createUser = async (req, res) => {
   try {
     const { name, email, password, roleId } = req.body;
 
     const emailExists = await User.findOne({ email });
     if (emailExists) return res.status(400).json({ message: "Email already exists" });
 
     const hashedPassword = await bcrypt.hash(password, 10);
     const newUser = new User({
       name,
       email,
       password: hashedPassword,
       role: roleId
     });
 
     await newUser.save();

     // Log Audit
     if (req.user) {
       await logAction(req.user.id, 'CREATE', 'USER_MANAGEMENT', { 
           targetUser: newUser.email, 
           details: `Created new user: ${newUser.name} (${newUser.email})` 
       });
     }

     res.status(201).json({ message: "User created successfully" });
   } catch (err) {
     res.status(500).json({ message: "Error creating user" });
   }
 };
 
 // @desc Edit User Details
 exports.updateUser = async (req, res) => {
   try {
     const { id } = req.params;
     const { name, email, roleId, status, customPermissions } = req.body;
 
     const oldUser = await User.findById(id).populate('role', 'name');
     if (!oldUser) return res.status(404).json({ message: "User not found" });

     const updatedUser = await User.findByIdAndUpdate(
       id,
       { name, email: email?.toLowerCase(), role: roleId, status, customPermissions },
       { new: true }
     ).populate('role', 'name');

     // Log Audit (Field Comparison)
     if (req.user && updatedUser) {
       const changes = [];
       if (oldUser.name !== updatedUser.name) changes.push(`name: "${oldUser.name}" -> "${updatedUser.name}"`);
       if (oldUser.email !== updatedUser.email) changes.push(`email: "${oldUser.email}" -> "${updatedUser.email}"`);
       if (oldUser.status !== updatedUser.status) changes.push(`status: "${oldUser.status}" -> "${updatedUser.status}"`);
       if (oldUser.role?.name !== updatedUser.role?.name) changes.push(`role: "${oldUser.role?.name}" -> "${updatedUser.role?.name}"`);

       if (changes.length > 0) {
           await logAction(req.user.id, 'UPDATE', 'USER_MANAGEMENT', { 
               targetUser: updatedUser.email, 
               details: changes.join(", ") 
           });
       }
     }

     res.json({ message: "User updated successfully", user: updatedUser });
   } catch (err) {
     res.status(500).json({ message: "Error updating user" });
   }
 };
 
 // @desc Soft Delete User
 exports.deleteUser = async (req, res) => {
   try {
     const user = await User.findById(req.params.id);
     if (!user) return res.status(404).json({ message: "User not found" });
 
     user.isDeleted = true;
     user.deletedAt = new Date();
     await user.save();

     // Log Audit
     if (req.user) {
       await logAction(req.user.id, 'DELETE', 'USER_MANAGEMENT', { 
           targetUser: user.email, 
           details: `Deactivated user account: ${user.name}` 
       });
     }

     res.json({ message: "User deactivated successfully (Soft Deleted)" });
   } catch (err) {
     res.status(500).json({ message: "Error deleting user" });
   }
 };
 
 // @desc Reset Password (Admin or Self)
 exports.resetPassword = async (req, res) => {
   try {
     const { userId, newPassword } = req.body;
     
      // Only allow admin or self-reset (Support case-insensitive Admin check)
      const isAdminByRole = req.user.role?.toLowerCase() === "admin";
      if (!isAdminByRole && req.user.id !== userId) {
        return res.status(403).json({ message: "Unauthorized password reset" });
      }
 
     const user = await User.findById(userId);
     if (!user) return res.status(404).json({ message: "User not found" });
 
     user.password = await bcrypt.hash(newPassword, 10);
     await user.save();
 
     res.json({ message: "Password reset successful" });
   } catch (err) {
     res.status(500).json({ message: "Error resetting password" });
   }
 };

// @desc Logout User
exports.logout = async (req, res) => {
  try {
    if (req.user) {
      await logAction(req.user.id, 'LOGOUT', 'AUTHENTICATION', { details: "User signed out" });
    }
    res.json({ message: "Logged out successfully" });
  } catch (err) {
    res.status(500).json({ message: "Error logging out" });
  }
};