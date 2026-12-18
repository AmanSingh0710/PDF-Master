import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { User } from "../src/models/User.js";

const api = process.env.API_URL ?? "http://127.0.0.1:4000";
const databaseUrl = process.env.MONGODB_URI;
if (!databaseUrl) {
  throw new Error("Set MONGODB_URI to an isolated test database before running this suite.");
}

async function request(path, { method = "GET", body, cookie } = {}) {
  const headers = {};
  if (body !== undefined) headers["content-type"] = "application/json";
  if (cookie) headers.cookie = cookie;
  const response = await fetch(`${api}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const contentType = response.headers.get("content-type") ?? "";
  const payload = contentType.includes("application/json")
    ? await response.json()
    : null;
  return { response, payload };
}

const testId = randomUUID();
const adminEmail = `mongoose-admin-${testId}@example.test`;
const customerEmail = `mongoose-customer-${testId}@example.test`;
const createdUserIds = [];

function sessionCookie(response) {
  const raw = response.headers.get("set-cookie");
  assert.ok(raw?.includes("pdf_master_session="), "session cookie not set");
  return raw.split(";")[0];
}

await mongoose.connect(databaseUrl, {
  serverSelectionTimeoutMS: 5000,
  maxPoolSize: 5,
});

try {
  assert.equal(mongoose.connection.readyState, 1, "Mongoose connection should be open");

  const adminPassword = "Admin-test-password-2026";
  const admin = await User.create({
    name: "Test Administrator",
    email: adminEmail,
    passwordHash: await bcrypt.hash(adminPassword, 4),
    role: "admin",
  });
  createdUserIds.push(admin._id);

  const customerPassword = "Customer-test-password-2026";
  const registration = await request("/api/auth/register", {
    method: "POST",
    body: {
      name: "Test Customer",
      email: customerEmail,
      password: customerPassword,
    },
  });
  assert.equal(registration.response.status, 201, "customer registration status");
  assert.equal(registration.payload.user.email, customerEmail);
  assert.equal(registration.payload.user.role, "user");
  const customerCookie = sessionCookie(registration.response);
  const customerId = registration.payload.user.id;
  createdUserIds.push(customerId);

  const duplicateRegistration = await request("/api/auth/register", {
    method: "POST",
    body: {
      name: "Duplicate Customer",
      email: customerEmail,
      password: customerPassword,
    },
  });
  assert.equal(duplicateRegistration.response.status, 409);

  const customerLogin = await request("/api/auth/login", {
    method: "POST",
    body: { email: customerEmail.toUpperCase(), password: customerPassword },
  });
  assert.equal(customerLogin.response.status, 200, "customer login status");
  const loginCookie = sessionCookie(customerLogin.response);

  const invalidLogin = await request("/api/auth/login", {
    method: "POST",
    body: { email: customerEmail, password: "wrong-password-123" },
  });
  assert.equal(invalidLogin.response.status, 401, "invalid password status");

  const currentUser = await request("/api/auth/me", { cookie: loginCookie });
  assert.equal(currentUser.response.status, 200, "JWT-authenticated /me status");
  assert.equal(currentUser.payload.user.id, customerId);

  const loggedOut = await request("/api/auth/me");
  assert.equal(loggedOut.response.status, 401, "unauthenticated /me status");

  const unauthenticatedAdmin = await request("/api/admin/users");
  assert.equal(unauthenticatedAdmin.response.status, 401, "admin route without JWT");

  const adminLogin = await request("/api/auth/login", {
    method: "POST",
    body: { email: admin.email, password: adminPassword },
  });
  assert.equal(adminLogin.response.status, 200, "admin login status");
  const adminCookie = sessionCookie(adminLogin.response);

  const invalidId = await request("/api/admin/users/not-an-object-id", {
    method: "PATCH",
    cookie: adminCookie,
    body: { plan: "premium" },
  });
  assert.equal(invalidId.response.status, 400, "invalid ObjectId status");

  const users = await request(`/api/admin/users?search=${encodeURIComponent(customerEmail)}`, {
    cookie: adminCookie,
  });
  assert.equal(users.response.status, 200, "admin user list status");
  assert.ok(users.payload.users.some((user) => user._id === customerId));

  const update = await request(`/api/admin/users/${customerId}`, {
    method: "PATCH",
    cookie: adminCookie,
    body: { plan: "premium" },
  });
  assert.equal(update.response.status, 200, "admin user update status");
  assert.equal(update.payload.user.plan, "premium");

  const stats = await request("/api/admin/stats", { cookie: adminCookie });
  assert.equal(stats.response.status, 200, "admin stats status");
  assert.ok(stats.payload.stats.totalUsers >= 2);

  const deleted = await request(`/api/admin/users/${customerId}`, {
    method: "DELETE",
    cookie: adminCookie,
  });
  assert.equal(deleted.response.status, 204, "admin user delete status");
  createdUserIds.pop();
  assert.equal(await User.exists({ _id: customerId }), null, "customer should be deleted");
  assert.ok(await User.exists({ _id: admin._id }), "admin record should remain");

  const connectionState = mongoose.connection.readyState;
  assert.equal(connectionState, 1, "connection should remain open before disconnect");
} finally {
  for (const id of createdUserIds) {
    await User.deleteOne({ _id: id });
  }
  await mongoose.disconnect();
}

assert.equal(mongoose.connection.readyState, 0, "Mongoose connection should close");
console.log("Mongoose integration tests passed: connection lifecycle, customer/admin auth, JWT, and user CRUD.");
