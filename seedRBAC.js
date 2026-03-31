require('dotenv').config();
const mongoose = require('mongoose');
const Permission = require('./Models/Permission');
const Role = require('./Models/Role');
const User = require('./Models/UserSchema');
const bcrypt = require('bcryptjs');

require('./DB/connection');

const seedRBAC = async () => {
  try {
    console.log('--- SEEDING RBAC DATA ---');

    // 1. Initial Permissions (25+ Granular Matrix)
    const permissionsData = [
      // 1. Dashboard
      { name: 'can_view_dashboard', category: 'Dashboard', description: 'Monitor clinical KPIs and caseload trends' },

      // 2. Patient Module (CRUD)
      { name: 'can_view_patients', category: 'Patient', description: 'Access clinical patient database' },
      { name: 'can_add_patient', category: 'Patient', description: 'Register new patients into the clinical registry' },
      { name: 'can_update_patient', category: 'Patient', description: 'Modify specific patient demographic or profile data' },
      { name: 'can_delete_patient', category: 'Patient', description: 'Deactivate/Delete patient clinical records' },

      // 3. Clinical Administration / Brongo Procedures (CRUD)
      { name: 'can_view_administration', category: 'Clinical', description: 'Access the clinical administration hub' },
      { name: 'can_add_brongo', category: 'Clinical', description: 'Record new bronchoscopy procedures' },
      { name: 'can_update_brongo', category: 'Clinical', description: 'Edit existing bronchoscopy clinical records' },
      { name: 'can_delete_brongo', category: 'Clinical', description: 'Remove or deactivate procedure records' },

      // 4. Reports & Analytics
      { name: 'can_view_reports', category: 'Report', description: 'Access forensic clinical reports and dashboards' },
      { name: 'can_export_reports', category: 'Report', description: 'Generate and export clinical data to Excel/PDF' },

      // 5. User Management (CRUD)
      { name: 'can_view_users', category: 'User', description: 'View system user accounts' },
      { name: 'can_add_user', category: 'User', description: 'Enroll new clinical or administrative staff' },
      { name: 'can_update_user', category: 'User', description: 'Modify user profile or password credentials' },
      { name: 'can_delete_user', category: 'User', description: 'Deactivate system access for staff' },

      // 6. Role Management (CRUD)
      { name: 'can_view_roles', category: 'Role', description: 'Review system access roles' },
      { name: 'can_add_role', category: 'Role', description: 'Create new customized access profiles' },
      { name: 'can_update_role', category: 'Role', description: 'Modify role permission assignments' },
      { name: 'can_delete_role', category: 'Role', description: 'Remove existing role profiles' },

      // 7. Audit & Settings
      { name: 'can_view_audit_logs', category: 'Security', description: 'Review forensic system audit trails' },
      { name: 'can_manage_settings', category: 'Security', description: 'Update system-wide configurations' },
    ];

    const permissions = [];
    for (const pData of permissionsData) {
      const p = await Permission.findOneAndUpdate({ name: pData.name }, pData, { upsert: true, new: true });
      permissions.push(p._id);
      console.log(`- Permission: ${p.name}`);
    }

    // 2. Role Sanitization (Admin Role Only)
    console.log('--- CONSOLIDATING TO ADMIN ROLE ---');
    const adminRole = await Role.findOneAndUpdate(
      { name: 'admin' },
      { 
        name: 'admin', 
        permissions, 
        description: 'Forensic administrative role with full clinical authorization' 
      },
      { upsert: true, new: true }
    );
    console.log(`- Role Synchronized: ${adminRole.name}`);

    // Delete all other roles
    const roleDeleteResult = await Role.deleteMany({ _id: { $ne: adminRole._id } });
    console.log(`- Role Cleanup: Removed ${roleDeleteResult.deletedCount} legacy roles`);

    // 3. User Sanitization (Basith & System User)
    console.log('--- SANITIZING USER REGISTRY ---');
    
    // a. Basith (Admin Account)
    const adminEmail = 'admin@iqra.com';
    const adminPassword = await bcrypt.hash('admin123', 10);
    const basithUser = await User.findOneAndUpdate(
        { email: adminEmail },
        { 
            name: 'Basith', 
            email: adminEmail, 
            password: adminPassword, 
            role: adminRole._id, 
            status: 'active' 
        },
        { upsert: true, new: true }
    );
    console.log(`- Account Synchronized: Basith (${adminEmail})`);

    // b. System User (Secondary Account)
    const systemEmail = 'user@iqra.com';
    const systemUser = await User.findOneAndUpdate(
        { email: systemEmail },
        { 
            name: 'User', 
            email: systemEmail, 
            password: await bcrypt.hash('user123', 10), 
            role: adminRole._id, 
            status: 'active' 
        },
        { upsert: true, new: true }
    );
    console.log(`- Account Synchronized: System User (${systemEmail})`);

    // c. Remove all other users
    const userDeleteResult = await User.deleteMany({ 
        _id: { $nin: [basithUser._id, systemUser._id] } 
    });
    console.log(`- User Cleanup: Excluded ${userDeleteResult.deletedCount} extraneous accounts`);

    console.log('--- SEEDING & SANITIZATION COMPLETE ---');
    process.exit(0);
  } catch (err) {
    console.error('Seed/Cleanup Error:', err);
    process.exit(1);
  }
};

seedRBAC();
