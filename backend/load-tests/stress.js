import { rampOptions } from './settings.js';
export { default, setup } from './workload.js';

export const options = rampOptions(300, [[1, 1 / 3], [1, 2 / 3], [1, 1], [3, 1], [1, 0]]);
