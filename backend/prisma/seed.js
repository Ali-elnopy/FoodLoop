require("dotenv").config();
const bcrypt = require("bcryptjs");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function main() {
  const password = process.env.SEED_PASSWORD || "ChangeMe123!";
  const passwordHash = await bcrypt.hash(password, 10);
  const users = [
    {
      fullName: "Demo Restaurant",
      email: "provider@foodloop.test",
      role: "FOOD_PROVIDER",
    },
    {
      fullName: "Demo Charity",
      email: "charity@foodloop.test",
      role: "CHARITY",
    },
    { fullName: "Platform Admin", email: "admin@foodloop.test", role: "ADMIN" },
  ];
  for (const u of users) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: { passwordHash },
      create: { ...u, passwordHash },
    });
  }
  console.log(
    "Seeded users (password from SEED_PASSWORD):",
    users.map((u) => u.email).join(", "),
  );
}

main().finally(() => prisma.$disconnect());
