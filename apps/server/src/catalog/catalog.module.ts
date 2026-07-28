import { Module } from "@nestjs/common";
import { BusinessModule } from "../business/business.module";
import { CatalogController } from "./catalog.controller";
import { CatalogService } from "./catalog.service";

@Module({
  imports: [BusinessModule],
  controllers: [CatalogController],
  providers: [CatalogService],
})
export class CatalogModule {}
