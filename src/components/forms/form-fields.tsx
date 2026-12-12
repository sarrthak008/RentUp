import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';

import { DateField } from '@/components/ui/date-field';
import { SwitchRow, TextArea, TextField, type TextFieldProps } from '@/components/ui/input';
import { SelectField, type SelectOption } from '@/components/ui/select-field';

type Base<T extends FieldValues> = {
  control: Control<T>;
  name: FieldPath<T>;
};

export function FormTextField<T extends FieldValues>({
  control,
  name,
  label,
  ...props
}: Base<T> & Omit<TextFieldProps, 'value' | 'onChangeText' | 'error' | 'label'> & { label?: string }) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <TextField
          {...props}
          label={label}
          value={field.value === undefined || field.value === null ? '' : String(field.value)}
          onChangeText={field.onChange}
          onBlur={field.onBlur}
          error={fieldState.error?.message}
        />
      )}
    />
  );
}

export function FormTextArea<T extends FieldValues>({
  control,
  name,
  label,
  ...props
}: Base<T> & Omit<TextFieldProps, 'value' | 'onChangeText' | 'error' | 'label' | 'multiline'> & {
    label?: string;
  }) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <TextArea
          {...props}
          label={label}
          value={field.value === undefined || field.value === null ? '' : String(field.value)}
          onChangeText={field.onChange}
          onBlur={field.onBlur}
          error={fieldState.error?.message}
        />
      )}
    />
  );
}

export function FormSelectField<T extends FieldValues>({
  control,
  name,
  label,
  options,
  ...props
}: Base<T> & {
  label?: string;
  options: SelectOption[];
  placeholder?: string;
  searchable?: boolean;
  required?: boolean;
  disabled?: boolean;
  emptyLabel?: string;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <SelectField
          {...props}
          label={label}
          options={options}
          value={field.value === undefined || field.value === null ? null : String(field.value)}
          onChange={field.onChange}
          error={fieldState.error?.message}
        />
      )}
    />
  );
}

export function FormDateField<T extends FieldValues>({
  control,
  name,
  label,
  optional,
  minimumDate,
  maximumDate,
}: Base<T> & {
  label: string;
  optional?: boolean;
  minimumDate?: Date;
  maximumDate?: Date;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <DateField
          label={label}
          optional={optional}
          minimumDate={minimumDate}
          maximumDate={maximumDate}
          value={field.value ? String(field.value) : null}
          onChange={field.onChange}
          error={fieldState.error?.message}
        />
      )}
    />
  );
}

export function FormSwitchField<T extends FieldValues>({
  control,
  name,
  label,
  description,
}: Base<T> & { label: string; description?: string }) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <SwitchRow
          label={label}
          description={description}
          value={Boolean(field.value)}
          onValueChange={field.onChange}
        />
      )}
    />
  );
}
