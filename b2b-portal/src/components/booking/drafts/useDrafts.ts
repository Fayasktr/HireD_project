import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getDraftTripRequestsApi,
  getDraftTripRequestByIdApi,
  deleteDraftTripRequestApi,
  type TripRequestData,
} from '../../../services/tripRequestService';

export interface UseDraftsOptions {
  limit?: number;
  onEditSuccess?: (draft: TripRequestData) => void;
  onDeleteSuccess?: (draftId: string) => void;
}

/**
 * Custom hook managing draft queries, pagination, and deletion.
 * Single Responsibility (SRP & DIP): Encapsulates draft state and API operations.
 */
export function useDrafts({
  limit = 5,
  onEditSuccess,
  onDeleteSuccess,
}: UseDraftsOptions = {}) {
  const [page, setPage] = useState(1);
  const [draftToDelete, setDraftToDelete] = useState<TripRequestData | null>(null);
  const [isLoadingDraftDetails, setIsLoadingDraftDetails] = useState(false);

  const queryClient = useQueryClient();

  // Fetch paginated drafts
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['draftTripRequests', page, limit],
    queryFn: () => getDraftTripRequestsApi({ page, limit }),
    staleTime: 10 * 1000,
  });

  const drafts: TripRequestData[] = data?.drafts || [];
  const pagination = data?.pagination || {
    total: 0,
    page: 1,
    limit,
    totalPages: 1,
  };

  const total = pagination.total;
  const totalPages = Math.max(pagination.totalPages, 1);

  // Delete draft mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await deleteDraftTripRequestApi(id);
      return id;
    },
    onSuccess: (deletedId) => {
      queryClient.invalidateQueries({ queryKey: ['draftTripRequests'] });
      setDraftToDelete(null);
      onDeleteSuccess?.(deletedId);
    },
  });

  // Edit draft: fetch full draft details via GET /api/v1/company/trip-requests/drafts/:id
  const handleEditDraft = async (draft: TripRequestData) => {
    setIsLoadingDraftDetails(true);
    try {
      const fullDraft = await getDraftTripRequestByIdApi(draft.id);
      onEditSuccess?.(fullDraft);
      return fullDraft;
    } catch {
      // Fallback to the draft object if individual fetch fails
      onEditSuccess?.(draft);
      return draft;
    } finally {
      setIsLoadingDraftDetails(false);
    }
  };

  return {
    page,
    setPage,
    limit,
    drafts,
    total,
    totalPages,
    isLoading,
    isError,
    error,
    isFetching,
    refetch,
    draftToDelete,
    setDraftToDelete,
    isDeleting: deleteMutation.isPending,
    confirmDelete: () => {
      if (draftToDelete) {
        deleteMutation.mutate(draftToDelete.id);
      }
    },
    handleEditDraft,
    isLoadingDraftDetails,
  };
}
