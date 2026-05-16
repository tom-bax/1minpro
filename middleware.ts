import { NextResponse, type NextRequest } from "next/server";

// Middleware minimal — la protection auth est gérée dans src/app/(app)/layout.tsx
export function middleware(_request: NextRequest) {
  return NextResponse.next();
}

export const config = {
  matcher: [],
};
