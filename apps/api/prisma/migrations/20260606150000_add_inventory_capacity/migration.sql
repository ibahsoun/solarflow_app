-- AlterTable: per-unit capacity rating for inventory items (kW/kWh/W/panels-per-unit).
ALTER TABLE "InventoryItem" ADD COLUMN "capacity" DECIMAL(12,2);
