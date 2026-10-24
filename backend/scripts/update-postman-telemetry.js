import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const postmanPath = path.resolve('..', 'docs', 'api', 'HireD.postman_collection.json');

// Read directly from git to avoid UTF-16 LE encoding artifacts
const rawJson = execSync('git show feat/admin-driver-governance:docs/api/HireD.postman_collection.json', {
  cwd: path.resolve('.'),
  encoding: 'utf8'
});

const collection = JSON.parse(rawJson);

// Find Admin Side
let adminSide = collection.item.find(i => i.name === 'Admin Side');
if (!adminSide) {
  console.log('Available top items:', collection.item.map(i => i.name));
  process.exit(1);
}

console.log('Admin Side subfolders before update:', adminSide.item.map(i => i.name));

const telemetryFolder = {
  name: '5. Live Operations Oversight & Telemetry (ADM-020 to ADM-022)',
  description: 'Real-time telemetry, truck en route monitoring, delay detection, and transit incident tracking.',
  item: [
    {
      name: '1. Get Live Ongoing Trips Roster (ADM-020)',
      request: {
        method: 'GET',
        header: [
          { key: 'Accept', value: 'application/json', type: 'text' },
          { key: 'Authorization', value: 'Bearer {{adminToken}}', type: 'text' }
        ],
        url: {
          raw: '{{baseUrl}}/api/v1/admin/trips/live?page=1&limit=10',
          host: ['{{baseUrl}}'],
          path: ['api', 'v1', 'admin', 'trips', 'live'],
          query: [
            { key: 'page', value: '1', description: 'Page number' },
            { key: 'limit', value: '10', description: 'Records per page' }
          ]
        },
        description: 'Retrieves all ongoing commercial freight trips en route with dynamic ETA and delay metrics.'
      }
    },
    {
      name: '2. Filter Live Ongoing Trips by District & Vehicle (ADM-020)',
      request: {
        method: 'GET',
        header: [
          { key: 'Accept', value: 'application/json', type: 'text' },
          { key: 'Authorization', value: 'Bearer {{adminToken}}', type: 'text' }
        ],
        url: {
          raw: '{{baseUrl}}/api/v1/admin/trips/live?district=Ernakulam&vehicleType=TATA_ACE',
          host: ['{{baseUrl}}'],
          path: ['api', 'v1', 'admin', 'trips', 'live'],
          query: [
            { key: 'district', value: 'Ernakulam' },
            { key: 'vehicleType', value: 'TATA_ACE' }
          ]
        },
        description: 'Filters active hauls by driver home district and required vehicle type.'
      }
    },
    {
      name: '3. Filter Delayed Live Trips (ADM-020)',
      request: {
        method: 'GET',
        header: [
          { key: 'Accept', value: 'application/json', type: 'text' },
          { key: 'Authorization', value: 'Bearer {{adminToken}}', type: 'text' }
        ],
        url: {
          raw: '{{baseUrl}}/api/v1/admin/trips/live?delayStatus=DELAYED',
          host: ['{{baseUrl}}'],
          path: ['api', 'v1', 'admin', 'trips', 'live'],
          query: [
            { key: 'delayStatus', value: 'DELAYED' }
          ]
        },
        description: 'Filters trips currently running behind their expected ETA completion time.'
      }
    },
    {
      name: '4. Filter Trips with Emergency Concerns (ADM-020)',
      request: {
        method: 'GET',
        header: [
          { key: 'Accept', value: 'application/json', type: 'text' },
          { key: 'Authorization', value: 'Bearer {{adminToken}}', type: 'text' }
        ],
        url: {
          raw: '{{baseUrl}}/api/v1/admin/trips/live?hasConcern=true',
          host: ['{{baseUrl}}'],
          path: ['api', 'v1', 'admin', 'trips', 'live'],
          query: [
            { key: 'hasConcern', value: 'true' }
          ]
        },
        description: 'Surfaces trips where the driver has raised an active pre-trip or in-transit incident concern.'
      }
    },
    {
      name: '5. Get Single Trip Live Telemetry (ADM-020)',
      request: {
        method: 'GET',
        header: [
          { key: 'Accept', value: 'application/json', type: 'text' },
          { key: 'Authorization', value: 'Bearer {{adminToken}}', type: 'text' }
        ],
        url: {
          raw: '{{baseUrl}}/api/v1/admin/trips/live/{{tripId}}',
          host: ['{{baseUrl}}'],
          path: ['api', 'v1', 'admin', 'trips', 'live', '{{tripId}}']
        },
        description: 'Retrieves live coordinates, route waypoints, driver metrics, and delay details for a specific trip.'
      }
    }
  ]
};

// Check if telemetry folder already exists
const existingIdx = adminSide.item.findIndex(i => i.name.includes('Telemetry') || i.name.includes('ADM-020'));
if (existingIdx >= 0) {
  adminSide.item[existingIdx] = telemetryFolder;
  console.log('Updated existing Telemetry folder');
} else {
  adminSide.item.push(telemetryFolder);
  console.log('Appended new Telemetry folder');
}

fs.writeFileSync(postmanPath, JSON.stringify(collection, null, 2), { encoding: 'utf8' });
console.log('Successfully updated HireD.postman_collection.json at', postmanPath);
