import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import helmet from "helmet";
import { AppModule } from "./app.module";

// Prisma returns Telegram ids as BigInt (they exceed 32-bit ints); JSON.stringify
// has no native BigInt support, so every response containing one would crash
// without this. Numeric string on the wire (e.g. "123456789") is fine — the
// frontend never does arithmetic on a telegram id, only compares/displays it.
(BigInt.prototype as unknown as { toJSON: () => string }).toJSON = function () {
  return this.toString();
};

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  app.use(helmet());
  // Only the deployed Mini App origin may call the API cross-origin; the bot
  // webhook and health check aren't browser-facing so CORS doesn't apply to them.
  app.enableCors({ origin: config.getOrThrow<string>("WEBAPP_URL") });

  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.setGlobalPrefix("api", { exclude: ["bot/webhook", "health", "calendar-integration/google/callback"] });

  const port = process.env.PORT ? Number(process.env.PORT) : 3000;
  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`Server listening on port ${port}`);
}

bootstrap();
