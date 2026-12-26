
import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

import app from "../app.js";

test("GET / should return server alive message", async () => {
  const response = await request(app).get("/");

  assert.equal(response.status, 200);
  assert.equal(response.text, "Server is alive!");
});
//This test sends a GET request to your Express application and checks the response.