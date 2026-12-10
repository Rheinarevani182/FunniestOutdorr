import React from 'react';
import { paymentState } from '../../utils/rentalFlow';
export function PaymentBadge({booking}) {
  const p=paymentState(booking);
  return <span className={'fo-payment '+p.key} role="status">{p.label}</span>;
}
