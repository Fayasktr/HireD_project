import { API_ENDPOINTS } from '@/constants/apiEndpoints';
import type { CustomChecklistItem } from '@/constants/tripCategories';
import { apiClient } from './api/apiClient';

export interface WorkTypeTemplate {
  id: string;
  name: string;
  description: string | null;
  checklistItems: CustomChecklistItem[];
  otpRequired: boolean;
  yardRuleRequired: boolean;
  isActive: boolean;
}

export async function fetchCompanyWorkTypeTemplates(): Promise<WorkTypeTemplate[]> {
  const response = await apiClient.get<{ data?: { templates?: WorkTypeTemplate[] }; templates?: WorkTypeTemplate[] }>(
    API_ENDPOINTS.WORK_TYPE_TEMPLATES,
  );
  const templates = response?.data?.templates ?? response?.templates;
  return Array.isArray(templates) ? templates : [];
}
