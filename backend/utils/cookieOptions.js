const isProduction = () =>
  process.env.NODE_ENV === "production" ||
  Boolean(process.env.FRONTEND_URL && process.env.FRONTEND_URL !== "http://localhost:5173");

export const getCookieOptions = () => ({
  httpOnly: true,
  secure: isProduction(),
  sameSite: isProduction() ? "none" : "lax",
  path: "/",
});
