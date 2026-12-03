export interface WorkTypeChecklistItem {
  id: string;
  label: string;
  required: boolean;
}

export interface WorkTypeTemplateRecord {
  id: string;
  name: string;
  description: string | null;
  checklistItems: WorkTypeChecklistItem[];
  otpRequired: boolean;
  yardRuleRequired: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateWorkTypeTemplateDto {
  name: string;
  description?: string | null;
  checklistItems: WorkTypeChecklistItem[];
  otpRequired: boolean;
  yardRuleRequired: boolean;
}

export interface UpdateWorkTypeTemplateDto {
  name?: string;
  description?: string | null;
  checklistItems?: WorkTypeChecklistItem[];
  otpRequired?: boolean;
  yardRuleRequired?: boolean;
}
