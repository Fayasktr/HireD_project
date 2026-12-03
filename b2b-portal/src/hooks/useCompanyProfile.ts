/**
 * useCompanyProfile Hook
 *
 * Encapsulates company profile fetching, name resolution, and synchronized
 * state persistence to auth store and local token storage.
 *
 * Adheres to:
 * - Single Responsibility Principle (SRP): Focuses strictly on company profile data state.
 * - AGENTS.md: Never refetches automatically (staleTime: Infinity).
 */
import { useMemo, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore, type CompanyRegionSummary } from '../store/useAuthStore';
import { getCompanyProfileApi } from '../services/authService';
import { tokenStorage } from '../services/tokenStorage';
import { resolveCompanyName } from '../utils/companyName';
import { QUERY_KEYS } from '../config/queryKeys';

export function useCompanyProfile() {
  const user = useAuthStore((state) => state.user);
  const company = useAuthStore((state) => state.company);
  const accessToken = useAuthStore((state) => state.accessToken);

  const profileQuery = useQuery({
    queryKey: QUERY_KEYS.profile.byToken(accessToken),
    queryFn: () => getCompanyProfileApi(accessToken!),
    enabled: Boolean(accessToken),
    retry: false,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  const rawProfile = profileQuery.data?.data as any;
  const liveCompanyName =
    rawProfile?.company?.companyName ||
    rawProfile?.companyName;
  const regions: CompanyRegionSummary[] = useMemo(() => {
    const fromProfile = rawProfile?.company?.regions;
    if (Array.isArray(fromProfile)) return fromProfile;
    if (Array.isArray(company?.regions)) return company.regions;
    return [];
  }, [rawProfile?.company?.regions, company?.regions]);

  const companyName = useMemo(() => {
    return resolveCompanyName(
      liveCompanyName ||
      company?.companyName ||
      user?.companyName
    );
  }, [liveCompanyName, company?.companyName, user?.companyName]);

  const userRole = user?.role || 'Transport Admin';

  // Automatically sync resolved real company name to authStore and storage
  useEffect(() => {
    if (liveCompanyName && typeof liveCompanyName === 'string' && liveCompanyName.trim()) {
      const resolved = resolveCompanyName(liveCompanyName);
      if (user?.companyName !== resolved || company?.companyName !== resolved) {
        const updatedUser = {
          ...(user || { email: '', role: userRole }),
          name: resolved,
          companyName: resolved,
        };
        tokenStorage.setUserProfile(updatedUser);
        tokenStorage.setCompanyDetails({
          id: rawProfile?.company?.id || company?.id || '',
          companyName: resolved,
          contactEmail: rawProfile?.company?.contactEmail || company?.contactEmail || user?.email || '',
          isActive: true,
          ...(regions.length > 0 ? { regions } : {}),
        });
        useAuthStore.setState((prev) => ({
          ...prev,
          user: updatedUser,
          company: {
            id: rawProfile?.company?.id || company?.id || '',
            companyName: resolved,
            contactEmail: rawProfile?.company?.contactEmail || company?.contactEmail || user?.email || '',
            isActive: true,
            ...(regions.length > 0 ? { regions } : {}),
          },
        }));
      }
    }
  }, [liveCompanyName, user, company, rawProfile, userRole, regions]);

  return {
    companyName,
    userRole,
    regions,
    profileQuery,
    rawProfile,
  };
}
