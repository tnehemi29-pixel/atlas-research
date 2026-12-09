-- AlterTable
ALTER TABLE "balance_sheets" ADD COLUMN     "equityMethodInvestments" DOUBLE PRECISION,
ADD COLUMN     "financeLeaseLiabilities" DOUBLE PRECISION,
ADD COLUMN     "noncontrollingInterest" DOUBLE PRECISION,
ADD COLUMN     "operatingLeaseLiabilities" DOUBLE PRECISION,
ADD COLUMN     "preferredStock" DOUBLE PRECISION;
