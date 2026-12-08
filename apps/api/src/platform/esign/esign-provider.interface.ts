export interface ESignCapabilities {
  providerKey: string;
  supportsExternalSigners: boolean;
  isQualifiedSignature: boolean;
}

export interface ESignCreatePayload {
  requestId: string;
  documentId: string;
  documentSha256: string;
  signatories: Array<{
    signatoryId: string;
    userId?: string | null;
    email?: string | null;
    name?: string | null;
    order: number;
  }>;
}

export interface ESignProvider {
  readonly providerKey: string;
  capabilities(): ESignCapabilities;
  createRequest(payload: ESignCreatePayload): Promise<{ providerRef: string }>;
  getStatus(providerRef: string): Promise<{ status: string }>;
}
