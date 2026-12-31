import assert from 'node:assert/strict';
import { DEMO_USERS } from '../src/data/demoUsers.js';
import { ROLES, ROLE_PERMISSIONS, roleCan } from '../src/config/permissions.js';
import { employees, departments } from '../src/data/employees.js';
import { cameras, zones } from '../src/data/cameras.js';

// 1. Verify all 22 roles & demo accounts
const roleValues = Object.values(ROLES);
assert.equal(roleValues.length, 22, 'Expected 22 RBAC roles');
assert.equal(DEMO_USERS.length, 22, 'Expected 22 demo users');
assert.equal(new Set(DEMO_USERS.map((u) => u.username)).size, 22, 'Demo usernames must be unique');
assert.equal(new Set(DEMO_USERS.map((u) => u.empId)).size, 22, 'Demo empIds must be unique');
for (const u of DEMO_USERS) {
  assert.ok(roleValues.includes(u.role), `Invalid role for ${u.username}: ${u.role}`);
  assert.ok(Array.isArray(ROLE_PERMISSIONS[u.role]), `Missing ROLE_PERMISSIONS for ${u.role}`);
}
console.log('✓ Unit 1 Passed: All 22 RBAC roles & demo users are uniquely defined and mapped');

// 2. Verify Principle of Least Privilege
assert.equal(roleCan(ROLES.SUPER_ADMIN, 'payroll'), true);
assert.equal(roleCan(ROLES.SUPER_ADMIN, 'settings'), true);
assert.equal(roleCan(ROLES.RECEPTIONIST, 'clinical'), false);
assert.equal(roleCan(ROLES.RECEPTIONIST, 'payroll'), false);
assert.equal(roleCan(ROLES.STAFF_EMPLOYEE || ROLES.EMPLOYEE, 'monitor'), false);
assert.equal(roleCan(ROLES.SECURITY_SUPERVISOR, 'monitor'), true);
assert.equal(roleCan(ROLES.PAYROLL_OFFICER, 'payroll'), true);
console.log('✓ Unit 2 Passed: RBAC least-privilege permission checks enforced');

// 3. Verify Workforce & Camera Datasets
assert.equal(departments.length, 12, 'Expected 12 hospital departments');
assert.equal(employees.length, 326, 'Expected 326 enrolled employees');
assert.equal(new Set(employees.map((e) => e.id)).size, 326, 'Employee IDs must be unique');
assert.ok(cameras.length >= 12, 'Expected at least 12 surveillance cameras');
assert.ok(zones.length >= 12, 'Expected at least 12 surveillance zones');
console.log('✓ Unit 3 Passed: 326 employees across 12 departments and 12+ cameras verified');

console.log('\nALL RBAC & DATA INTEGRITY UNIT TESTS PASSED!');
