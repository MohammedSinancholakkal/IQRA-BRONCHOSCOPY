const mongoose = require("mongoose");
require("dotenv").config();
require("./DB/connection");
const Role = require("./Models/Role");
const User = require("./Models/UserSchema");

const cleanupSystemRoles = async () => {
  try {
    console.log("Starting role consolidation...");

    // 1. Identify roles
    const adminRole = await Role.findOne({ name: "Admin" });
    const superAdminRole = await Role.findOne({ name: "SuperAdmin" });

    if (!adminRole) {
      console.error("Critical Error: 'Admin' role not found. Run updateAdmin.js or seed first.");
      process.exit(1);
    }

    if (!superAdminRole) {
      console.log("Note: 'SuperAdmin' role already removed or does not exist.");
    } else {
      // 2. Check for users assigned to SuperAdmin (safety check)
      const affectedUsers = await User.find({ role: superAdminRole._id });
      if (affectedUsers.length > 0) {
        console.log(`Migrating ${affectedUsers.length} users from 'SuperAdmin' to 'Admin'...`);
        await User.updateMany({ role: superAdminRole._id }, { role: adminRole._id });
      }

      // 3. Delete the redundant SuperAdmin role
      await Role.findByIdAndDelete(superAdminRole._id);
      console.log("Redundant 'SuperAdmin' role deleted successfully.");
    }

    console.log("Role consolidation complete.");
    process.exit(0);
  } catch (err) {
    console.error("Cleanup Error:", err);
    process.exit(1);
  }
};

cleanupSystemRoles();
