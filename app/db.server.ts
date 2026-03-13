import { PrismaClient } from "@prisma/client";

declare global {
  // eslint-disable-next-line no-var
  var prismaGlobal: PrismaClient;
}

// In development, use a global instance to prevent multiple connections
// In production, create a new instance
if (process.env.NODE_ENV !== "production") {
  if (!global.prismaGlobal) {
    global.prismaGlobal = new PrismaClient();
  }
  // Use the global instance in development
  var prisma = global.prismaGlobal;
} else {
  // Create a new instance in production
  var prisma = new PrismaClient();
}

export default prisma;
