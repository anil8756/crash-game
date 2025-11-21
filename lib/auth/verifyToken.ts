import jwt from "jsonwebtoken";
import { NextRequest } from "next/server";

export function verifyToken(req: NextRequest) {
  try {
    const header = req.headers.get("authorization");
    if (!header) return null;

    if (!header.startsWith("Bearer ")) return null;

    const token = header.replace("Bearer ", "").trim();
    if (!token) return null;

    const decoded = jwt.verify(token, process.env.JWT_SECRET!);

    return decoded as { userId: string; address: string };
  } catch (err) {
    return null;
  }
}
