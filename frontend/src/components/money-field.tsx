import type { ComponentProps } from 'react';
import { TextField } from '@/components/ui-kit';
import { formatMoneyInput, parseMoneyInput } from '@/utils/money-input';

type MoneyFieldProps = Omit<ComponentProps<typeof TextField>, 'value' | 'onChangeText' | 'keyboardType'> & {
  value: string;
  onChangeText: (value: string) => void;
  allowNegative?: boolean;
};

export function MoneyField({ value, onChangeText, allowNegative = false, ...props }: MoneyFieldProps) {
  return <TextField {...props} value={formatMoneyInput(value)}
    onChangeText={(text) => onChangeText(parseMoneyInput(text, allowNegative))}
    keyboardType={allowNegative ? 'numbers-and-punctuation' : 'decimal-pad'} />;
}
