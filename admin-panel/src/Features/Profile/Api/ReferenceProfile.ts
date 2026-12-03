import type { OperatingLocation, PointOfContactConfig, AdminProfile } from '../Types'

export const EMPTY_ADMIN_PROFILE: AdminProfile = {
  name: '',
  email: '',
  contact: null,
  zones: [],
}

export const EMPTY_POINT_OF_CONTACT: PointOfContactConfig = {
  email: '',
  primaryPhone: '',
  secondaryPhone: '',
  whatsappNumber: '',
  emergencyHotline: '',
  supportHours: '',
  updatedAt: '',
  updatedBy: '',
}

export const REFERENCE_LOCATIONS: OperatingLocation[] = [
  {
    id: 'loc-kochi-01',
    name: 'Kochi (Cochin)',
    region: 'Kerala - Central Zone',
    hubAddress: 'Infopark Phase 2 Cargo Hub, Kakkanad, Kochi, Kerala 682042',
    operatingRadiusKm: 50,
    contactPhone: '+919847012345',
    status: 'ACTIVE',
    fleetCount: 42,
    createdAt: '2026-01-15T08:00:00.000Z',
    updatedAt: '2026-10-20T11:30:00.000Z',
  },
  {
    id: 'loc-tvm-02',
    name: 'Thiruvananthapuram (Trivandrum)',
    region: 'Kerala - South Zone',
    hubAddress: 'Technopark Phase 3 Logistics Node, Kazhakkoottam, Thiruvananthapuram 695583',
    operatingRadiusKm: 40,
    contactPhone: '+919847012346',
    status: 'ACTIVE',
    fleetCount: 28,
    createdAt: '2026-02-01T09:00:00.000Z',
    updatedAt: '2026-10-18T14:15:00.000Z',
  },
  {
    id: 'loc-clt-03',
    name: 'Kozhikode (Calicut)',
    region: 'Kerala - North Zone',
    hubAddress: 'Cyberpark Commercial Transport Center, Nellikode, Kozhikode 673016',
    operatingRadiusKm: 35,
    contactPhone: '+919847012347',
    status: 'ACTIVE',
    fleetCount: 19,
    createdAt: '2026-03-10T10:00:00.000Z',
    updatedAt: '2026-10-15T09:45:00.000Z',
  },
  {
    id: 'loc-tcr-04',
    name: 'Thrissur',
    region: 'Kerala - Central Zone',
    hubAddress: 'Puzhakkal Industrial Belt Hub, Thrissur 680553',
    operatingRadiusKm: 30,
    contactPhone: '+919847012348',
    status: 'ACTIVE',
    fleetCount: 15,
    createdAt: '2026-05-20T11:00:00.000Z',
    updatedAt: '2026-10-10T16:20:00.000Z',
  },
]

export const REFERENCE_POINT_OF_CONTACT: PointOfContactConfig = {
  email: 'support@hired.com',
  primaryPhone: '+919847012345',
  secondaryPhone: '+914842987654',
  whatsappNumber: '+919847012345',
  supportHours: '24/7 Dedicated Ops Desk',
  emergencyHotline: '+919847099999',
  updatedAt: '2026-10-27T10:00:00.000Z',
  updatedBy: 'Super Admin',
}

export const REFERENCE_ADMIN_PROFILE: AdminProfile = {
  name: 'Alex Smith',
  email: 'superadmin@hired.com',
  contact: {
    supportEmail: 'support@hired.com',
    supportPhone: '+919847012345',
    secondaryPhone: null,
    whatsappOperationsNumber: '+919847012345',
    emergencyNumber: '+919847099999',
  },
  zones: [
    {
      id: 'loc-kochi-01',
      name: 'Kochi (Cochin)',
      address: 'Infopark Phase 2 Cargo Hub, Kakkanad, Kochi, Kerala 682042',
      phone: '+919847012345',
      status: 'ACTIVE',
    },
    {
      id: 'loc-tvm-02',
      name: 'Thiruvananthapuram (Trivandrum)',
      address: 'Technopark Phase 3 Logistics Node, Kazhakkoottam, Thiruvananthapuram 695583',
      phone: '+919847012346',
      status: 'ACTIVE',
    },
    {
      id: 'loc-clt-03',
      name: 'Kozhikode (Calicut)',
      address: 'Cyberpark Commercial Transport Center, Nellikode, Kozhikode 673016',
      phone: '+919847012347',
      status: 'ACTIVE',
    },
    {
      id: 'loc-tcr-04',
      name: 'Thrissur',
      address: 'Puzhakkal Industrial Belt Hub, Thrissur 680553',
      phone: '+919847012348',
      status: 'ACTIVE',
    },
  ],
}

