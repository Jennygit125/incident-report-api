import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../db"; // Prisma client


// Define type for authenticated user
interface AuthenticatedUser {
  id: number;
  email: string;
  role: string;
}

// Define what you expect inside the JWT
interface DecodedToken{
  id: number;
  role: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser; 
    }
  }
}

export const isAuthenticated = async (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "No token provided" });
  }

  const token = authHeader.split(" ")[1];
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    return res.status(500).json({ message: "Server configuration error" });
  }

  try {

    const decoded = jwt.verify(token, secret);

    // 1. Type Guard: Ensure it's an object with an 'id'
    if (typeof decoded === 'object' && decoded !== null && 'id' in decoded) {
      const payload = decoded as DecodedToken;

      const user = await prisma.user.findUnique({
        where: { id: Number(payload.id), deletedAt: null },
        select: { id: true, email: true, role: true }
      });

      if (!user) {
        return res.status(401).json({ message: "User no longer exists" });
      }

      req.user = user;
      next();
    } else {
      // 2. Handle the case where the token doesn't have an ID
      return res.status(401).json({ message: "Invalid token structure" });
    }
  } catch (e: any) {
    // 3. Catch block handles errors from jwt.verify and the DB query
    if (e.name === "TokenExpiredError") {
      return res.status(401).json({ message: "Token expired, please login again" });
    }
    if (e.name === "JsonWebTokenError") {
      return res.status(401).json({ message: "Invalid token" });
    }
    return res.status(401).json({ message: "Unauthorized" });
  }
};

export const authorizeRoles = (...roles: string[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    // Safety check for user existence
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: "Forbidden: insufficient permission" });
    }
    next();
  };
};