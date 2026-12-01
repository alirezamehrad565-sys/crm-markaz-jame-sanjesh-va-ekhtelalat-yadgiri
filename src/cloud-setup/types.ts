export interface VerifyResultLike {
  ok: boolean;
  message: string;
}

export interface WizardHandlers {
  onTestNode(workerUrl: string, nodeCode: string, nodeKey: string): Promise<VerifyResultLike>;
  onTestToken(token: string): Promise<VerifyResultLike>;
  onFinish(input: WizardInput): Promise<void>;
  onSkip(): void;
}

export interface WizardInput {
  worker_url: string;
  node_code: string;
  node_key: string;
  cf_token: string;
}
