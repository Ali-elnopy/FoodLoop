-- AlterTable
ALTER TABLE "donations" ADD COLUMN     "donor_type" VARCHAR(30) NOT NULL DEFAULT 'grocery_partner',
ADD COLUMN     "item_category" VARCHAR(30) NOT NULL DEFAULT 'produce',
ADD COLUMN     "item_shelf_life_days" INTEGER NOT NULL DEFAULT 7,
ADD COLUMN     "item_storage" VARCHAR(30) NOT NULL DEFAULT 'ambient',
ADD COLUMN     "item_value_per_unit" DECIMAL(10,2) NOT NULL DEFAULT 2.50;
