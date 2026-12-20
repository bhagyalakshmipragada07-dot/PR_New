import { Pipe, type PipeTransform } from '@angular/core';

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });

/** Formats an amount as money. Change the locale/currency above to localize the whole app. */
@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    return currency.format(value ?? 0);
  }
}

/** Splits PascalCase enum values for display, e.g. "CashOnDelivery" -> "Cash On Delivery". */
@Pipe({ name: 'words' })
export class WordsPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return (value ?? '').replace(/([a-z])([A-Z])/g, '$1 $2');
  }
}
