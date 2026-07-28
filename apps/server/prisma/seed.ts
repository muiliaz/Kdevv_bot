import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/**
 * Creates one demo business so you have something to open in the Mini App
 * right after `docker compose up` + `prisma migrate dev`. Set
 * SEED_OWNER_TELEGRAM_ID to your own Telegram numeric id (see README —
 * @userinfobot gives it to you) so you can log in as its owner.
 */
async function main() {
  const ownerTelegramId = BigInt(process.env.SEED_OWNER_TELEGRAM_ID ?? "000000000");

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 14);

  const business = await prisma.business.upsert({
    where: { slug: "demo-salon" },
    update: {},
    create: {
      slug: "demo-salon",
      name: "Демо Салон Красоты",
      timezone: "Europe/Moscow",
      ownerTelegramId,
      tariff: "basic",
      subscriptionStatus: "trialing",
      subscriptionExpiresAt: expiresAt,
      members: { create: { telegramId: ownerTelegramId, role: "owner" } },
      services: {
        create: [
          { name: "Стрижка", durationMinutes: 40, price: 1500, sortOrder: 0 },
          { name: "Окрашивание", durationMinutes: 120, price: 4500, sortOrder: 1 },
          { name: "Маникюр", durationMinutes: 60, price: 2000, sortOrder: 2 },
        ],
      },
      scheduleSlots: {
        create: [
          // Пн-Пт: 09:00-13:00 и 14:00-18:00 (обеденный перерыв)
          ...[1, 2, 3, 4, 5].flatMap((dayOfWeek) => [
            { dayOfWeek, startTime: "09:00", endTime: "13:00" },
            { dayOfWeek, startTime: "14:00", endTime: "18:00" },
          ]),
          // Сб: 10:00-15:00, Вс — выходной (нет строк)
          { dayOfWeek: 6, startTime: "10:00", endTime: "15:00" },
        ],
      },
    },
  });

  // eslint-disable-next-line no-console
  console.log(`Seeded business "${business.name}" (slug: ${business.slug}, id: ${business.id})`);
}

main()
  .catch((err) => {
    // eslint-disable-next-line no-console
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
