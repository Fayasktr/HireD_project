import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
import { DriverDetailsController } from '../../src/modules/driver-details/controllers/driver-details.controller.js';
import type { IDriverDetailsService } from '../../src/modules/driver-details/services/driver-details.service.js';
import type { IDriverVehicleCapabilitiesService } from '../../src/modules/driver-details/services/driver-vehicle-capabilities.service.js';
import type { IDriverAccountSecurityService } from '../../src/modules/driver-details/services/driver-account-security.service.js';

function mockRes(): Response {
  return {
    locals: { driverId: 'driver-1' },
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  } as unknown as Response;
}

describe('DriverDetailsController document upload API', () => {
  let service: {
    requestDocumentUploadUrl: ReturnType<typeof vi.fn>;
    completeDocumentUpload: ReturnType<typeof vi.fn>;
  };
  let controller: DriverDetailsController;

  beforeEach(() => {
    service = {
      requestDocumentUploadUrl: vi.fn().mockResolvedValue({
        objectKey: 'driver-documents/driver-1/PAN/SINGLE/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
        uploadUrl: 'https://s3.example.test/upload',
        expiresAt: '2026-10-26T12:00:00.000Z',
      }),
      completeDocumentUpload: vi.fn().mockResolvedValue({
        documentType: 'PAN',
        side: 'SINGLE',
        status: 'PENDING_REVIEW',
      }),
    };
    controller = new DriverDetailsController(
      service as unknown as IDriverDetailsService,
      {} as IDriverVehicleCapabilitiesService,
      {} as IDriverAccountSecurityService,
    );
  });

  it('POST upload-url creates a signed upload session for the document type', async () => {
    const res = mockRes();
    const req = {
      params: { type: 'PAN' },
      body: { contentType: 'image/jpeg' },
    } as unknown as Request;

    await controller.requestDocumentUploadUrl(req, res);

    expect(service.requestDocumentUploadUrl).toHaveBeenCalledWith('driver-1', {
      documentType: 'PAN',
      contentType: 'image/jpeg',
    });
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: true,
        message: 'Upload URL created',
        data: expect.objectContaining({
          uploadUrl: 'https://s3.example.test/upload',
        }),
      }),
    );
  });

  it('POST upload-url forwards FRONT side for two-sided documents', async () => {
    const res = mockRes();
    const req = {
      params: { type: 'AADHAAR' },
      body: { contentType: 'image/jpeg', side: 'FRONT' },
    } as unknown as Request;

    await controller.requestDocumentUploadUrl(req, res);

    expect(service.requestDocumentUploadUrl).toHaveBeenCalledWith('driver-1', {
      documentType: 'AADHAAR',
      contentType: 'image/jpeg',
      side: 'FRONT',
    });
  });

  it('POST complete confirms upload and returns pending review status', async () => {
    const res = mockRes();
    const req = {
      params: { type: 'PAN' },
      body: {
        objectKey: 'driver-documents/driver-1/PAN/SINGLE/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
        originalFileName: 'pan.jpg',
        contentType: 'image/jpeg',
        sizeBytes: 2048,
      },
    } as unknown as Request;

    await controller.completeDocumentUpload(req, res);

    expect(service.completeDocumentUpload).toHaveBeenCalledWith('driver-1', {
      documentType: 'PAN',
      objectKey: 'driver-documents/driver-1/PAN/SINGLE/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
      originalFileName: 'pan.jpg',
      contentType: 'image/jpeg',
      sizeBytes: 2048,
    });
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: true,
        message: 'Document submitted successfully. Please wait for admin verification.',
        data: {
          documentType: 'PAN',
          side: 'SINGLE',
          status: 'PENDING_REVIEW',
        },
      }),
    );
  });
});
