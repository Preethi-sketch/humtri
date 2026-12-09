export const PLATFORM_NAME = 'Humtri';
export const MIN_HOURLY_RATE_USD = 20;
export const MIN_HOURLY_PAYOUT_USD = 20;
export const PLATFORM_FEE_RATE = 0.15;
export const SHORT_TRIAL_MINUTES = 10;

export const USER_ROLES = {
  SEEKER: 'task_seeker',
  PROVIDER: 'task_provider',
};

export const ROLE_LABELS = {
  [USER_ROLES.SEEKER]: 'Task Seeker',
  [USER_ROLES.PROVIDER]: 'Task Provider',
};

export function isUnpaidTrialTask(task = {}) {
  return Boolean(task?.is_unpaid_trial);
}

export function getEffectiveHourlyPayoutUsd(task = {}) {
  if (isUnpaidTrialTask(task)) {
    return 0;
  }
  const rawRate = Number(
    task?.hourly_rate_usd ??
      task?.hourly_payout_usd ??
      task?.rate_usd ??
      MIN_HOURLY_PAYOUT_USD
  );
  if (!Number.isFinite(rawRate) || rawRate <= 0) {
    return MIN_HOURLY_PAYOUT_USD;
  }
  return Math.max(MIN_HOURLY_PAYOUT_USD, rawRate);
}

export function meetsMinimumHourlyPayout(taskOrRate = {}) {
  if (typeof taskOrRate === 'number') {
    return Number.isFinite(taskOrRate) && taskOrRate >= MIN_HOURLY_PAYOUT_USD;
  }
  if (isUnpaidTrialTask(taskOrRate)) {
    return true;
  }
  const rawRate = Number(
    taskOrRate?.hourly_rate_usd ??
      taskOrRate?.hourly_payout_usd ??
      taskOrRate?.rate_usd
  );
  return Number.isFinite(rawRate) && rawRate >= MIN_HOURLY_PAYOUT_USD;
}

export function calculatePlatformFee(amountUsd) {
  const num = Number(amountUsd) || 0;
  return Number((num * PLATFORM_FEE_RATE).toFixed(2));
}

export function calculateNetPayout(amountUsd) {
  const num = Number(amountUsd) || 0;
  return Number((num * (1 - PLATFORM_FEE_RATE)).toFixed(2));
}
