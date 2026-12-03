import { rampOptions } from './settings.js';
export { default, setup } from './workload.js';

export const options = rampOptions(100, [[1, 0.2], [1, 0.5], [1, 1], [5, 1], [1, 0]]);
