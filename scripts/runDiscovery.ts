import { runDiscovery } from '../src/excel/discovery.js';

runDiscovery('templates', 'generated')
  .then(() => {
    console.log('Discovery completed successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Discovery failed:', error);
    process.exit(1);
  });
