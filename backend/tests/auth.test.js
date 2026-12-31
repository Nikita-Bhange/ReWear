
import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../app.js";
import jwt from "jsonwebtoken";


test("Register should reject missing fields", async () => {
  const response = await request(app)
    .post("/api/auth/register")
    .send({});

  assert.equal(response.status, 400);
  assert.equal(
    response.body.message,
    "Provide a name, valid email, and password with at least 8 characters, one uppercase letter, and one number."
  );
});

test("Login should reject missing fields", async () => {
  const response = await request(app)
    .post("/api/auth/login")
    .send({});

  assert.equal(response.status, 400);
  assert.equal(
    response.body.message,
    "Email and password are required"
  );
});

test("Logout should clear the authentication cookie", async () => {
  const response = await request(app)
    .post("/api/auth/logout");

  assert.equal(response.status, 200);
  assert.equal(response.body.message, "Logged out");
  assert.ok(response.headers["set-cookie"]);
});


test("GET /api/auth/me should reject requests without a token", async () => {
  const response = await request(app)
    .get("/api/auth/me");

  assert.equal(response.status, 401);
  assert.equal(response.body.message, "Not authenticated");
});

test("GET /api/auth/admin should reject requests without a token", async () => {
  const response = await request(app)
    .get("/api/auth/admin");

  assert.equal(response.status, 401);
  assert.equal(response.body.message, "Not authenticated");
});

test("OTP routes are removed", async () => {
  for (const path of ["verifyOtp", "sendOtp", "resendOtp", "verifyForgotOtp"]) {
    const response = await request(app).post(`/api/auth/${path}`).send({});
    assert.equal(response.status, 404);
  }
});

test("Password reset rejects a missing token", async () => {
  const response = await request(app)
    .post("/api/auth/resetPassword")
    .send({ password: "StrongPass1" });

  assert.equal(response.status, 400);
});


// Expired JWT
test("GET /api/auth/me should reject an expired token", async () => {
  const token = jwt.sign(
    { id: 1 },
    process.env.JWT_SECRET,
    { expiresIn: "-1s" }
  );

  const response = await request(app)
    .get("/api/auth/me")
    .set("Authorization", `Bearer ${token}`);

  assert.equal(response.status, 401);
  assert.equal(response.body.message, "Invalid token");
});
