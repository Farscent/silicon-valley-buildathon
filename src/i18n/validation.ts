import { t } from "./index";
export function installValidation() {
  const invalid = (event: Event) => {
    const input = event.target;
    if (!(
      input instanceof HTMLInputElement ||
      input instanceof HTMLTextAreaElement ||
      input instanceof HTMLSelectElement
    ))
      return;
    input.setCustomValidity("");
    const valid = input.validity;
    const message = valid.valueMissing
      ? t("validation.required")
      : valid.typeMismatch
        ? t("validation.email")
        : valid.tooShort
          ? t("validation.length", {
              min: (input as HTMLInputElement).minLength,
            })
          : valid.rangeOverflow || valid.rangeUnderflow
            ? t("validation.range", {
                min: (input as HTMLInputElement).min,
                max: (input as HTMLInputElement).max,
              })
            : valid.stepMismatch || valid.badInput
              ? t("validation.number")
              : t("validation.invalid");
    input.setCustomValidity(message);
  };
  document.addEventListener("invalid", invalid, true);
  document.addEventListener(
    "input",
    (event) => {
      const input = event.target;
      if (
        input instanceof HTMLInputElement ||
        input instanceof HTMLTextAreaElement ||
        input instanceof HTMLSelectElement
      )
        input.setCustomValidity("");
    },
    true,
  );
}
