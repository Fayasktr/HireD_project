/**
 * ==============================================================================
 * Companies Domain Models, Entities & Contracts
 * File: companies.types.ts (Full Dot Notation per agent.md)
 * Part of the Model [M] in Modular MVC Architecture
 * ==============================================================================
 */

export interface CompanyProps {
  id: string;
  companyName: string;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  notes?: string | null;
  passwordHash: string;
  driverSplitPercent: number;
  companySplitPercent: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CompanyPublicDto {
  id: string;
  companyName: string;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  notes: string | null;
  driverSplitPercent: number;
  companySplitPercent: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export class CompanyEntity {
  public readonly id: string;
  public readonly companyName: string;
  public readonly contactPerson: string;
  public readonly contactEmail: string;
  public readonly contactPhone: string;
  public readonly address: string;
  public readonly notes: string | null;
  public readonly passwordHash: string;
  public readonly driverSplitPercent: number;
  public readonly companySplitPercent: number;
  public readonly isActive: boolean;
  public readonly createdAt: Date;
  public readonly updatedAt: Date;

  constructor(props: CompanyProps) {
    this.id = props.id;
    this.companyName = props.companyName;
    this.contactPerson = props.contactPerson;
    this.contactEmail = props.contactEmail.toLowerCase().trim();
    this.contactPhone = props.contactPhone.trim();
    this.address = props.address.trim();
    this.notes = props.notes ?? null;
    this.passwordHash = props.passwordHash;
    this.driverSplitPercent = Number(props.driverSplitPercent);
    this.companySplitPercent = Number(props.companySplitPercent);
    this.isActive = props.isActive;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  /**
   * Sanitized public representation stripping password hash
   */
  public toJSON(): CompanyPublicDto {
    return {
      id: this.id,
      companyName: this.companyName,
      contactPerson: this.contactPerson,
      contactEmail: this.contactEmail,
      contactPhone: this.contactPhone,
      address: this.address,
      notes: this.notes,
      driverSplitPercent: this.driverSplitPercent,
      companySplitPercent: this.companySplitPercent,
      isActive: this.isActive,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}

export interface CreateCompanyDto {
  companyName: string;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  notes?: string | null;
  driverSplitPercent: number;
  companySplitPercent: number;
}

export interface CreateCompanyResult {
  company: CompanyPublicDto;
  emailDispatched: boolean;
  generatedPassword?: string;
}

export interface CreateCompanyRepoInput {
  companyName: string;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  notes?: string | null;
  passwordHash: string;
  driverSplitPercent: number;
  companySplitPercent: number;
  isActive: boolean;
}

export interface ICompaniesRepository {
  findById(id: string): Promise<CompanyEntity | null>;
  findByEmail(email: string): Promise<CompanyEntity | null>;
  findByName(companyName: string): Promise<CompanyEntity | null>;
  findAll(filter?: Record<string, unknown>): Promise<CompanyEntity[]>;
  create(data: CreateCompanyRepoInput): Promise<CompanyEntity>;
  existsByEmail(email: string): Promise<boolean>;
}

export interface ICompaniesService {
  createCompany(dto: CreateCompanyDto): Promise<CreateCompanyResult>;
  getCompanyById(id: string): Promise<CompanyEntity>;
  generateCompanyPassword(companyName: string): string;
}
