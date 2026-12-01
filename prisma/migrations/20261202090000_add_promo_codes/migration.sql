CREATE TYPE "PromoType" AS ENUM ('PERCENT', 'FIXED');

ALTER TABLE "Order" ADD COLUMN "promoCode" TEXT;
ALTER TABLE "Order" ADD COLUMN "discountTotal" DECIMAL(10,2) NOT NULL DEFAULT 0;

CREATE TABLE "PromoCode" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "type" "PromoType" NOT NULL,
    "value" DECIMAL(10,2) NOT NULL,
    "minSubtotal" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "maxUses" INTEGER,
    "usedCount" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PromoCode_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "PromoCode" ADD CONSTRAINT "PromoCode_value_positive" CHECK ("value" > 0);
ALTER TABLE "PromoCode" ADD CONSTRAINT "PromoCode_usedCount_non_negative" CHECK ("usedCount" >= 0);
ALTER TABLE "PromoCode" ADD CONSTRAINT "PromoCode_maxUses_check" CHECK ("maxUses" IS NULL OR "usedCount" <= "maxUses");
ALTER TABLE "PromoCode" ADD CONSTRAINT "PromoCode_percent_value" CHECK ("type" <> 'PERCENT' OR "value" <= 100);
ALTER TABLE "Order" ADD CONSTRAINT "Order_discountTotal_non_negative" CHECK ("discountTotal" >= 0);
ALTER TABLE "Order" ADD CONSTRAINT "Order_discountTotal_lte_subtotal" CHECK ("discountTotal" <= "subtotal");

CREATE UNIQUE INDEX "PromoCode_code_key" ON "PromoCode"("code");
CREATE INDEX "PromoCode_active_idx" ON "PromoCode"("active");
ALTER TABLE "Order" ADD CONSTRAINT "Order_refundedTotal_lte_paid" CHECK ("refundedTotal" <= "subtotal" - "discountTotal");

