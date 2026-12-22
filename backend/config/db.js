import prisma from "./prisma.js";

const connectDB = async () => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    console.log("Connected successfully: PostgreSQL via Prisma");
  } catch (error) {
    console.error("DB connection failed:", error.message);
    await prisma.$disconnect().catch(() => {});
    process.exit(1);
  }
};

export const disconnectDB = async () => {
  await prisma.$disconnect();
};

export default connectDB;
