import fs from 'fs';
import path from 'path';

export async function loadRefundPolicy(): Promise<string> {
  try {
    const policyPath = path.join(process.cwd(), 'data', 'refund_policy.md');
    return fs.readFileSync(policyPath, 'utf8');
  } catch (error) {
    console.error('Error loading refund policy:', error);
    return 'Refund Policy not available. General guidelines: refunds allowed only within 30 days, physical products must be delivered, not used, and no duplicate refunds.';
  }
}
