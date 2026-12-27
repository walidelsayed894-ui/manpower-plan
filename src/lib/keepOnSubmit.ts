import { startTransition, type FormEvent } from "react";

// React clears a form after its `action` has run, which also puts controlled drop-downs back to
// their first option on screen while the state behind them keeps the real choice. Forms with
// such drop-downs submit through this instead, so nothing typed is lost when there is an error.
export const keepOnSubmit =
  (action: (data: FormData) => void) => (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => action(data));
  };
