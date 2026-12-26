import { test } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";

test("JWT should contain the correct user ID and role", () => {
  const secret = "rewear-test-secret";

  const token = jwt.sign(
    { id: 10, role: "user" },
    secret
  );

  const decoded = jwt.verify(token, secret);

  assert.equal(decoded.id, 10);
  assert.equal(decoded.role, "user");
});

test("Admin JWT should contain admin role", () => {
  const secret = "rewear-test-secret";

  const token = jwt.sign(
    { id: 20, role: "admin" },
    secret
  );

  const decoded = jwt.verify(token, secret);

  assert.equal(decoded.id, 20);
  assert.equal(decoded.role, "admin");
});

test("Invalid JWT should be rejected", () => {
  const secret = "rewear-test-secret";

  assert.throws(() => {
    jwt.verify("invalid-token", secret);
  });
});