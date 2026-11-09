import jwt from "jsonwebtoken";
import User from "../models/User.js";

export async function authenticate(req, res, next) {
  const token = req.headers.authorization?.startsWith("Bearer ")
    ? req.headers.authorization.slice(7)
    : null;
  if (!token)
    return res.status(401).json({ message: "Authentication required." });
  try {
    const claims = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(claims.userId).select("name email role disabled accountStatus tokenVersion");
    if (!user || user.disabled || (user.accountStatus && user.accountStatus !== "active") || (claims.tokenVersion ?? 0) !== (user.tokenVersion || 0))
      return res.status(401).json({ message: "This account is unavailable." });
    req.user = { userId: user._id.toString(), name: user.name, email: user.email, role: user.role };
    return next();
  } catch {
    return res.status(401).json({ message: "Invalid or expired token." });
  }
}

export async function authenticateOptional(req, _res, next) {
  const token = req.headers.authorization?.startsWith("Bearer ")
    ? req.headers.authorization.slice(7)
    : null;
  if (token) {
    try {
      const claims = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(claims.userId).select("name email role disabled accountStatus tokenVersion");
      if (user && !user.disabled && (!user.accountStatus || user.accountStatus === "active") && (claims.tokenVersion ?? 0) === (user.tokenVersion || 0)) req.user = { userId: user._id.toString(), name: user.name, email: user.email, role: user.role };
    }
    catch { /* Public reads remain available for expired or invalid tokens. */ }
  }
  return next();
}

export const requireAdmin = (req, res, next) =>
  authorize("admin")(req, res, next);

export const authorize =
  (...roles) =>
  (req, res, next) => {
    const currentRole = String(req.user?.role || "").toLowerCase();
    if (!req.user || !roles.some((role) => role.toLowerCase() === currentRole))
      return res.status(403).json({ message: "Access denied." });
    return next();
  };
