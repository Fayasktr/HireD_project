// ==============================================================================
// Auth Controller: Presentation Layer Contract & Scaffolding (C in MVCS)
// Enforces Dependency Inversion Principle (DIP): Depends strictly on IAuthService
// ==============================================================================

import { Request, Response } from 'express';
import { IAuthService } from './auth.service.js';

export interface IAuthController {
  register(req: Request, res: Response): Promise<void>;
  login(req: Request, res: Response): Promise<void>;
  refreshToken(req: Request, res: Response): Promise<void>;
  logout(req: Request, res: Response): Promise<void>;
  getProfile(req: Request, res: Response): Promise<void>;
}

export class AuthController implements IAuthController {
  constructor(public readonly authService: IAuthService) {}

  public async register(_req: Request, _res: Response): Promise<void> {
    throw new Error('Endpoint handler not implemented yet. Scaffolding phase.');
  }

  public async login(_req: Request, _res: Response): Promise<void> {
    throw new Error('Endpoint handler not implemented yet. Scaffolding phase.');
  }

  public async refreshToken(_req: Request, _res: Response): Promise<void> {
    throw new Error('Endpoint handler not implemented yet. Scaffolding phase.');
  }

  public async logout(_req: Request, _res: Response): Promise<void> {
    throw new Error('Endpoint handler not implemented yet. Scaffolding phase.');
  }

  public async getProfile(_req: Request, _res: Response): Promise<void> {
    throw new Error('Endpoint handler not implemented yet. Scaffolding phase.');
  }
}
