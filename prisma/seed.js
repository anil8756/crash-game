// prisma/seed.js
const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcrypt");

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  await prisma.crashBet.deleteMany({});
  await prisma.crashRound.deleteMany({});
  await prisma.user.deleteMany({});

  const adminPassword = await bcrypt.hash("Admin@123", 10);
  const adminUser = await prisma.user.create({
    data: {
      email: "admin@crashgame.com",
      password: adminPassword,
      balance: 0,
    },
  });
  console.log("Created admin:", adminUser.email);

  const testUsers = [];
  for (let i = 1; i <= 5; i++) {
    const pass = await bcrypt.hash(`Test@${i}`, 10);
    const user = await prisma.user.create({
      data: {
        email: `user${i}@mail.com`,
        password: pass,
        balance: 1000,
      },
    });
    testUsers.push(user);
  }
  console.log(`Created ${testUsers.length} test users`);

  const round1 = await prisma.crashRound.create({
    data: {
      roundId: "seed-round-1",
      serverSeed: "server-seed-1",
      clientSeed: "client-seed-1",
      nonce: 1,
      crashPoint: 2.45,
      startedAt: new Date(),
      endedAt: new Date(),
      status: "CRASHED",
      totalWagered: 200,
      totalPaidOut: 300,
    },
  });

  const round2 = await prisma.crashRound.create({
    data: {
      roundId: "seed-round-2",
      serverSeed: "server-seed-2",
      clientSeed: "client-seed-2",
      nonce: 2,
      crashPoint: 10.54,
      startedAt: new Date(),
      endedAt: new Date(),
      status: "CRASHED",
      totalWagered: 500,
      totalPaidOut: 200,
    },
  });

  console.log("Created sample crash rounds");

  for (const u of testUsers) {
    await prisma.crashBet.create({
      data: {
        userId: u.id,
        roundId: round1.roundId,
        amount: 20,
        autoCashoutAt: 2,
        cashedOut: true,
        cashoutMultiplier: 2,
        win: 40,
        status: "CASHED_OUT",
      },
    });
  }

  for (const u of testUsers) {
    await prisma.crashBet.create({
      data: {
        userId: u.id,
        roundId: round2.roundId,
        amount: 50,
        autoCashoutAt: null,
        cashedOut: false,
        win: 0,
        status: "LOST",
      },
    });
  }

  console.log("Created sample bets");
}

main()
  .then(() => {
    console.log("Database seeded successfully.");
    prisma.$disconnect();
  })
  .catch((e) => {
    console.error("Seed error:", e);
    prisma.$disconnect();
    process.exit(1);
  });
