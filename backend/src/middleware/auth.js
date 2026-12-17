import jwt from "jsonwebtoken";

function extractSessionUser(req) {
  const token = req.cookies?.pdf_master_session;
  const secret = process.env.JWT_SECRET;

  if (!token || !secret) {
    return null;
  }

  try {
    const payload = jwt.verify(token, secret);
    if (
      typeof payload === "object" &&
      payload !== null &&
      typeof payload.sub === "string" &&
      (payload.role === "user" || payload.role === "admin")
    ) {
      return { id: payload.sub, role: payload.role };
    }
  } catch {
    // Expired or malformed tokens fall through to null.
  }

  return null;
}

export function optionalAuth(req, _res, next) {
  req.user = extractSessionUser(req);
  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: "Authentication required." });
  }
  return next();
}

export function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: "Authentication required." });
  }
  if (req.user.role !== "admin") {
    return res.status(403).json({ error: "Admin access required." });
  }
  return next();
}