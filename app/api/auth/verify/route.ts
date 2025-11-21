import { NextRequest, NextResponse } from "next/server";
import { SiweMessage } from "siwe";
import { prisma } from "@/lib/prisma";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET!;

export async function POST(req: NextRequest) {
  try {
    const { message, signature } = await req.json();

    if (!message || !signature)
      return NextResponse.json({ error: "Bad request" }, { status: 400 });

    const siweMessage = new SiweMessage(message);
    const fields = await siweMessage.verify({ signature });

    const address : any = fields.data.address.toLowerCase();

    // Find or create user
    let user : any = await prisma.user.findUnique({ where: { address } });

    if (!user) {
      user = await prisma.user.create({
        data: { address },
      });
    }

    // Generate session token (JWT)
    const token = jwt.sign(
      { userId: user.id, address: user.address },
      JWT_SECRET,
      { expiresIn: "30d" }
    );

    return NextResponse.json({ token, user });
  } catch (err) {
    console.error("SIWE ERROR:", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }
}
