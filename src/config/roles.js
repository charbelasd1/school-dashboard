// Role-based access control (RBAC) definition.
// Each role is granted a list of permissions; routes check permissions, not role names,
// so adding a new role only requires editing this file.
const ROLES = ['viewer', 'staff', 'admin'];

const PERMISSIONS = {
  viewer: ['read'],
  staff: ['read', 'create', 'update', 'enroll'],
  admin: ['read', 'create', 'update', 'enroll', 'delete', 'manageUsers'],
};

function hasPermission(role, permission) {
  return (PERMISSIONS[role] || []).includes(permission);
}

module.exports = { ROLES, PERMISSIONS, hasPermission };
