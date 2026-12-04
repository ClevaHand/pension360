import { z } from "zod";

const money = z.number().int().min(0).max(1_000_000_000, "Enter an amount up to ₦1 billion.");
const retirementAge = z.number().int().min(19).max(100);

export const comparisonSchema = z.object({
  monthlyContributionNaira: money,
  retirementAge
});

export const retirementPlanSchema = comparisonSchema.extend({
  currentBalanceNaira: money,
  currentAge: z.number().int().min(18).max(99),
  annualReturnPercent: z.number().min(-50).max(50),
  inflationPercent: z.number().min(0).max(50)
}).refine((plan) => plan.retirementAge > plan.currentAge, {
  path: ["retirementAge"],
  message: "Retirement age must be higher than your current age."
});

export type RetirementPlan = z.infer<typeof retirementPlanSchema>;

export function projectRetirement(plan: RetirementPlan) {
  const years = plan.retirementAge - plan.currentAge;
  const monthlyGrowth = (1 + plan.annualReturnPercent / 100) ** (1 / 12);
  let balance = plan.currentBalanceNaira;

  for (let month = 0; month < years * 12; month++) {
    balance = balance * monthlyGrowth + plan.monthlyContributionNaira;
  }

  return {
    projectedBalanceNaira: Math.round(balance),
    purchasingPowerNaira: Math.round(balance / (1 + plan.inflationPercent / 100) ** years)
  };
}
