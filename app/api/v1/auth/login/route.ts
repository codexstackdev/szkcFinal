import { connectDB } from "@/lib/connect";
import adminModel from "@/models/adminSchema";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { NextRequest, NextResponse } from "next/server";

const DEPT_HOME = {
  vehicle: "/vehicle",
  musical: "/musical",
  appliance: "/appliances",
  super: "/superadmin",
} as const;

export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json();
    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email ||
      !password
    )
      return NextResponse.json(
        { success: false, message: "Invalid parameters" },
        { status: 400 },
      );
    await connectDB();
    const user = await adminModel.findOne({ email });
    if (!user)
      return NextResponse.json(
        { success: false, message: "Invalid email or password" },
        { status: 400 },
      );
    const verifyPassword = await bcrypt.compare(password, user.password);
    if (!verifyPassword)
      return NextResponse.json(
        { success: false, message: "Invalid email or password" },
        { status: 400 },
      );
    if (user.status === "unverified")
      return NextResponse.json(
        { success: false, message: "Awaiting admin approval" },
        { status: 400 },
      );
    const applianceSsoId = process.env.APPLIANCE_SSO_SUPERADMIN_ID?.trim();
    const openApplianceDashboard =
      user.status === "verified" &&
      user.dept === "super" &&
      Boolean(applianceSsoId) &&
      String(user._id) === applianceSsoId;
    const response = NextResponse.json(
      {
        success: true,
        message: "Logged in successfully",
        redirect: openApplianceDashboard
          ? "/appliances/sso"
          : user.dept in DEPT_HOME
            ? DEPT_HOME[user.dept as keyof typeof DEPT_HOME]
            : "/",
      },
      { status: 200 },
    );
    const token = jwt.sign(
      { id: user._id, dept: user.dept },
      process.env.SECRET_KEY as string,
      { expiresIn: "1d" },
    );
    response.cookies.set({
      name: "tkn",
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
    return response;
  } catch {
    return NextResponse.json(
      { success: false, message: "Server Unreachable" },
      { status: 500 },
    );
  }
}
