export const thresholds = {
  'http_req_duration{phase:workload}': ['p(95)<300'],
  'http_req_failed{phase:workload}': ['rate<0.01'],
  'checks{phase:workload}': ['rate>=0.99'],
};

export function rampOptions(peak, levels) {
  const multiplier = __ENV.RAMP_SECONDS ? Number(__ENV.RAMP_SECONDS) : 30;
  const maxVus = __ENV.PEAK_VUS ? Number(__ENV.PEAK_VUS) : peak;
  if (!Number.isInteger(maxVus) || maxVus < 1 || maxVus > peak ||
      !Number.isInteger(multiplier) || multiplier < 1) {
    throw new Error('Use a positive integer RAMP_SECONDS and a PEAK_VUS within the scenario limit.');
  }

  return {
    thresholds,
    stages: levels.map(([duration, fraction]) => ({
      duration: `${duration * multiplier}s`,
      target: Math.ceil(maxVus * fraction),
    })),
  };
}
