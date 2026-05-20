import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'madCurrency'
})
export class MadCurrencyPipe implements PipeTransform {

  transform(value: unknown, ...args: unknown[]): unknown {
    return null;
  }

}
