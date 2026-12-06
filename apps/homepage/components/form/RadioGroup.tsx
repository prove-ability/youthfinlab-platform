import { UseFormRegister, FieldValues, Path } from "react-hook-form";

interface RadioGroupProps<T extends FieldValues> {
  options: string[];
  name: Path<T>;
  register: UseFormRegister<T>;
}

const RadioGroup = <T extends FieldValues>({
  options,
  name,
  register,
}: RadioGroupProps<T>) => {
  return (
    <div className="grid gap-x-5 sm:flex sm:flex-wrap">
      {options.map((option) => (
        <label
          key={option}
          className="flex min-h-12 cursor-pointer items-center gap-2 text-sm"
        >
          <input
            {...register(name)}
            type="radio"
            value={option}
            required
            className="size-4 shrink-0 accent-primary"
          />
          <span>{option}</span>
        </label>
      ))}
    </div>
  );
};

export default RadioGroup;
