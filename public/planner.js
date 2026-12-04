const naira = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 0
});

const planPath = "/api/planning/plan";

function readPlannerInputs(form) {
  return Object.fromEntries(
    Array.from(form.querySelectorAll("input[name]"), (input) => [input.name, input.valueAsNumber])
  );
}

function fillPlannerInputs(form, plan) {
  for (const input of form.querySelectorAll("input[name]")) {
    input.value = plan[input.name];
  }
}

function renderPlannerColumn(panel, column, result) {
  const values = result ? {
    contribution: naira.format(result.plan.monthlyContributionNaira),
    age: result.plan.retirementAge,
    balance: naira.format(result.forecast.projectedBalanceNaira),
    purchasingPower: naira.format(result.forecast.purchasingPowerNaira)
  } : {};
  for (const cell of panel.querySelectorAll(`[data-${column}]`)) {
    cell.textContent = values[cell.dataset[column]] ?? "—";
  }
}

async function loadRetirementPlanner(planner) {
  const planForm = planner.querySelector("[data-plan-form]");
  const comparisonForm = planner.querySelector("[data-comparison-form]");
  const panel = planner.querySelector("[data-comparison-panel]");
  const status = planner.querySelector("[data-plan-status]");
  const comparisonStatus = planner.querySelector("[data-comparison-status]");
  const signIn = planner.querySelector("[data-planner-sign-in]");
  const planFields = planForm.querySelector("fieldset");
  const comparisonFields = comparisonForm.querySelector("fieldset");

  const showSignIn = () => {
    status.textContent = "Sign in to access your retirement plan.";
    signIn.hidden = false;
    planForm.hidden = true;
    panel.hidden = true;
  };

  const showPlan = (result, savedNow = false) => {
    fillPlannerInputs(planForm, result.plan);
    fillPlannerInputs(comparisonForm, result.plan);
    renderPlannerColumn(panel, "saved", result);
    renderPlannerColumn(panel, "alternative", null);
    panel.hidden = false;
    comparisonStatus.textContent = "";
    status.textContent = result.storage === "memory"
      ? "Demo plan saved in temporary storage. It may disappear when the server restarts."
      : savedNow ? "Retirement plan saved." : "Your saved plan is ready to edit.";
  };

  try {
    const result = await apiRequest(planPath);
    if (result.plan) {
      showPlan(result);
    } else {
      status.textContent = "Enter your details to create a retirement plan.";
    }
    planFields.disabled = false;
  } catch (error) {
    if (error.status === 401) {
      showSignIn();
    } else {
      status.textContent = "Your plan could not be loaded. Reload the page to try again.";
    }
    return;
  }

  planForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const plan = readPlannerInputs(planForm);
    planFields.disabled = true;
    comparisonFields.disabled = true;
    status.textContent = "Saving your plan…";
    try {
      const saved = await apiRequest(planPath, { method: "PUT", body: JSON.stringify(plan) });
      showPlan(saved, true);
    } catch (error) {
      if (error.status === 401) {
        showSignIn();
      } else {
        status.textContent = error.message;
      }
    } finally {
      planFields.disabled = false;
      comparisonFields.disabled = false;
    }
  });

  comparisonForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const alternative = readPlannerInputs(comparisonForm);
    planFields.disabled = true;
    comparisonFields.disabled = true;
    renderPlannerColumn(panel, "alternative", null);
    comparisonStatus.textContent = "Comparing plans…";
    try {
      const result = await apiRequest("/api/planning/compare", {
        method: "POST",
        body: JSON.stringify(alternative)
      });
      renderPlannerColumn(panel, "saved", result.saved);
      renderPlannerColumn(panel, "alternative", result.alternative);
      const difference = result.alternative.forecast.purchasingPowerNaira - result.saved.forecast.purchasingPowerNaira;
      comparisonStatus.textContent = difference === 0
        ? "Both plans have the same estimated purchasing power at retirement."
        : `The alternative has ${naira.format(Math.abs(difference))} ${difference > 0 ? "more" : "less"} estimated purchasing power at retirement.`;
    } catch (error) {
      if (error.status === 401) {
        showSignIn();
      } else {
        comparisonStatus.textContent = error.message;
      }
    } finally {
      planFields.disabled = false;
      comparisonFields.disabled = false;
    }
  });
}

async function loadPlanSummary(summary) {
  const title = summary.querySelector("[data-plan-summary-value]");
  const status = summary.querySelector("[data-plan-summary-message]");
  try {
    const { plan, forecast } = await apiRequest(planPath);
    if (!plan) {
      status.textContent = "Create a plan to see your projected balance here.";
      return;
    }
    title.textContent = naira.format(forecast.projectedBalanceNaira);
    status.textContent = `Estimated at age ${plan.retirementAge}. About ${naira.format(forecast.purchasingPowerNaira)} in today’s naira.`;
  } catch (error) {
    status.textContent = error.status === 401
      ? "Sign in to view your saved plan."
      : "Your plan could not be loaded. Try opening the planner.";
  }
}

const retirementPlanner = document.querySelector("[data-retirement-planner]");
const planSummary = document.querySelector("[data-plan-summary]");
if (retirementPlanner) loadRetirementPlanner(retirementPlanner);
if (planSummary) loadPlanSummary(planSummary);
