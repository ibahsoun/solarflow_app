import { NestFactory } from "@nestjs/core";
import { ConfigService } from "@nestjs/config";
import { ValidationPipe } from "@nestjs/common";
import { AppModule } from "./app.module";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  // Global input validation; DTOs are wired per-module in later milestones.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  const config = app.get(ConfigService);
  const port = config.get<number>("PORT", 3000);
  const webOrigin = config.get<string>("WEB_ORIGIN", "http://localhost:5173");

  app.enableCors({ origin: webOrigin, credentials: true });

  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`SolarFlow API listening on http://localhost:${port}`);
}

void bootstrap();
