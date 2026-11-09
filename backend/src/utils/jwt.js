import jwt from "jsonwebtoken";

export const createToken = (user) =>
  jwt.sign(
    { userId: user._id.toString(), role: user.role, tokenVersion: user.tokenVersion || 0 },
    process.env.JWT_SECRET,
    { expiresIn: "7d" },
  );
