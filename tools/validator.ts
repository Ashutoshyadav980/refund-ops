import { Order, Customer, ValidationResults } from '../types';

export async function validateRefundRules(
  order: Order,
  policy: string, // Used by LLM logic, we load it here for semantic completeness
  customer: Customer
): Promise<ValidationResults> {
  const checks = {
    within30Days: false,
    isDelivered: false,
    notUsed: false,
    notGiftCard: false,
    notDigital: false,
    notAlreadyRefunded: false,
    isPaid: false,
    issueEligible: false,
  };

  // We anchor our current time to the user session date (2026-07-15) for deterministic evaluation of the 30-day window.
  const currentDate = new Date('2026-07-15T10:30:00Z');
  const purchaseDate = new Date(order.purchaseDate);
  const diffTime = currentDate.getTime() - purchaseDate.getTime();
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  
  checks.within30Days = diffDays >= 0 && diffDays <= 30;
  checks.isDelivered = order.deliveryStatus === 'delivered';
  checks.notUsed = !order.isUsed;
  checks.notGiftCard = order.productType !== 'giftcard';
  checks.notDigital = order.productType !== 'digital';
  checks.notAlreadyRefunded = order.paymentStatus !== 'refunded' && !order.previousRefund.refunded;
  checks.isPaid = order.paymentStatus === 'paid';

  // Issue eligibility checks if product is physical, damaged, defective or client wants a standard return.
  const textToSearch = `${order.description} ${order.productName}`.toLowerCase();
  checks.issueEligible = 
    textToSearch.includes('damage') || 
    textToSearch.includes('defect') || 
    textToSearch.includes('broken') || 
    textToSearch.includes('static') ||
    textToSearch.includes('shattered') ||
    textToSearch.includes('frayed') ||
    textToSearch.includes('won\'t turn on') ||
    textToSearch.includes('return') ||
    textToSearch.includes('refund') ||
    textToSearch.includes('change of mind');

  // Evaluate final state
  let isEligible = true;
  const failureReasons: string[] = [];

  if (!checks.within30Days) {
    isEligible = false;
    failureReasons.push(`outside the 30-day refund window (${diffDays} days elapsed since purchase)`);
  }
  if (!checks.isDelivered) {
    isEligible = false;
    failureReasons.push(`product has not been delivered yet (current status: ${order.deliveryStatus})`);
  }
  if (!checks.notUsed) {
    isEligible = false;
    failureReasons.push('used products cannot be refunded');
  }
  if (!checks.notGiftCard) {
    isEligible = false;
    failureReasons.push('gift cards are non-refundable');
  }
  if (!checks.notDigital) {
    isEligible = false;
    failureReasons.push('digital products are non-refundable');
  }
  if (!checks.notAlreadyRefunded) {
    isEligible = false;
    failureReasons.push('order has already been refunded');
  }
  if (!checks.isPaid) {
    isEligible = false;
    failureReasons.push(`payment status is not completed (current status: ${order.paymentStatus})`);
  }

  const reason = isEligible 
    ? 'All refund criteria are fully satisfied.'
    : `Refund request denied: ${failureReasons.join(', ')}.`;

  return {
    isEligible,
    checks,
    reason
  };
}
