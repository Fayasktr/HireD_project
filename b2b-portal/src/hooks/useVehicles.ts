import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../store/useAuthStore';
import {
  getCompanyVehiclesApi,
  addCompanyVehicleApi,
  updateCompanyVehicleApi,
  deleteCompanyVehicleApi,
  mapBackendVehicleToCompanyVehicle,
  type AddVehiclePayload,
  type UpdateVehiclePayload,
  type GetVehiclesQueryParams,
} from '../services/vehicleService';
import type { CompanyVehicle } from '../components/dashboard/fleetTypes';
import { useDashboardCountsActions } from './useDashboardCounts';
import { QUERY_KEYS } from '../config/queryKeys';
import { VEHICLE_STATUS } from '../constants/vehicleConstants';

/**
 * Hook to retrieve the list of vehicles belonging to the authenticated company.
 */
export function useCompanyVehicles(params: GetVehiclesQueryParams = {}) {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useQuery({
    queryKey: ['companyVehicles', 'list', params, accessToken],
    queryFn: async () => {
      if (!accessToken) return [];
      const response = await getCompanyVehiclesApi(params, accessToken);
      const list = response?.data?.vehicles || [];
      return list.map(mapBackendVehicleToCompanyVehicle);
    },
    enabled: Boolean(accessToken),
    staleTime: 0,
    refetchOnMount: 'always',
  });
}

/**
 * Hook providing React Query mutations with optimistic UI updates and cache invalidation
 * for Add, Update, and Delete vehicle operations.
 */
export function useVehicleMutations() {
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((state) => state.accessToken);
  const { invalidateCounts } = useDashboardCountsActions();

  const addVehicleMutation = useMutation({
    mutationFn: (payload: AddVehiclePayload) =>
      addCompanyVehicleApi(payload, accessToken || undefined),
    onSuccess: (response) => {
      const newVehicle = mapBackendVehicleToCompanyVehicle(response.data.vehicle);
      queryClient.setQueriesData<CompanyVehicle[]>(
        { queryKey: ['companyVehicles'] },
        (old = []) => {
          if (!Array.isArray(old)) return [newVehicle];
          if (old.some((v) => v.id === newVehicle.id)) return old;
          return [newVehicle, ...old];
        }
      );
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicles.all });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicles.searchRoot });
      // Update sidebar fleet badge
      invalidateCounts();
    },
  });

  const updateVehicleMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateVehiclePayload }) =>
      updateCompanyVehicleApi(id, payload, accessToken || undefined),
    onMutate: async ({ id, payload }) => {
      await queryClient.cancelQueries({ queryKey: ['companyVehicles'] });

      const previousSnapshots = queryClient.getQueriesData<CompanyVehicle[]>({
        queryKey: ['companyVehicles'],
      });

      queryClient.setQueriesData({ queryKey: ['companyVehicles'] }, (oldData: any) => {
        if (!oldData) return oldData;
        if (Array.isArray(oldData)) {
          return oldData.map((v: CompanyVehicle) =>
            v.id === id
              ? {
                  ...v,
                  ...(payload.makeAndModel !== undefined && { makeAndModel: payload.makeAndModel }),
                  ...(payload.registrationNumber !== undefined && {
                    registrationNumber: payload.registrationNumber,
                  }),
                  ...(payload.transmission !== undefined && { transmission: payload.transmission }),
                  ...(payload.fuelType !== undefined && { fuelType: payload.fuelType }),
                  ...(payload.vehicleType !== undefined && { vehicleType: payload.vehicleType }),
                  ...(payload.isAvailable !== undefined && {
                    status: payload.isAvailable ? VEHICLE_STATUS.AVAILABLE : VEHICLE_STATUS.ON_TRIP,
                  }),
                }
              : v
          );
        }
        return oldData;
      });

      return { previousSnapshots };
    },
    onError: (_err, _variables, context) => {
      if (context?.previousSnapshots) {
        for (const [key, data] of context.previousSnapshots) {
          queryClient.setQueryData(key, data);
        }
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicles.all });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicles.searchRoot });
      // Update sidebar fleet badge
      invalidateCounts();
    },
  });

  const deleteVehicleMutation = useMutation({
    mutationFn: (vehicleId: string) =>
      deleteCompanyVehicleApi(vehicleId, accessToken || undefined),
    onMutate: async (vehicleId: string) => {
      await queryClient.cancelQueries({ queryKey: ['companyVehicles'] });

      const previousSnapshots = queryClient.getQueriesData<CompanyVehicle[]>({
        queryKey: ['companyVehicles'],
      });

      queryClient.setQueriesData({ queryKey: ['companyVehicles'] }, (oldData: any) => {
        if (!oldData) return oldData;
        if (Array.isArray(oldData)) {
          return oldData.filter((v: CompanyVehicle) => v.id !== vehicleId);
        }
        return oldData;
      });

      return { previousSnapshots };
    },
    onError: (_err, _variables, context) => {
      if (context?.previousSnapshots) {
        for (const [key, data] of context.previousSnapshots) {
          queryClient.setQueryData(key, data);
        }
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicles.all });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicles.searchRoot });
      // Update sidebar fleet badge
      invalidateCounts();
    },
  });

  return {
    addVehicleMutation,
    updateVehicleMutation,
    deleteVehicleMutation,
  };
}
