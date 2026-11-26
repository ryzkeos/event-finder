import { useId, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { Icon } from './icon';
import { IconButton } from './button';

interface Common {
  label: string;
  error?: string;
  hint?: string;
  field_class?: string;
}

function Messages({ id, error, hint }: { id: string; error?: string; hint?: string }) {
  if (error) {
    return (
      <p id={`${id}_msg`} className="field_error" role="alert">
        {error}
      </p>
    );
  }
  return hint ? (
    <p id={`${id}_msg`} className="field_hint">
      {hint}
    </p>
  ) : null;
}

type TextFieldProps = Common & Omit<InputHTMLAttributes<HTMLInputElement>, 'placeholder'>;

export function TextField({ label, error, hint, field_class, type = 'text', id: given_id, ...rest }: TextFieldProps) {
  const auto_id = useId();
  const id = given_id ?? auto_id;
  const [shown, set_shown] = useState(false);
  const is_password = type === 'password';
  const always_float = type === 'datetime-local' || type === 'date' || type === 'time';
  const classes = ['field', error ? 'field_invalid' : '', always_float ? 'field_float' : '', is_password || always_float ? 'field_icon_end' : '', field_class ?? '']
    .filter(Boolean)
    .join(' ');

  return (
    <div className={classes}>
      <input
        id={id}
        type={is_password && shown ? 'text' : type}
        placeholder=" "
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${id}_msg` : undefined}
        {...rest}
        onClick={(event) => {
          rest.onClick?.(event);
          if (always_float) {
            try {
              event.currentTarget.showPicker?.();
            } catch {
              return;
            }
          }
        }}
      />
      <label htmlFor={id}>{label}</label>
      {is_password ? (
        <IconButton className="field_icon_btn" icon={shown ? 'eye_off' : 'eye'} label={shown ? 'Hide Password' : 'Show Password'} onClick={() => set_shown((value) => !value)} />
      ) : null}
      {always_float ? <span className="field_icon_mask" aria-hidden="true"><Icon name={type === 'time' ? 'clock' : 'calendar'} className="field_icon" /></span> : null}
      <Messages id={id} error={error} hint={hint} />
    </div>
  );
}

type TextAreaProps = Common & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'placeholder'>;

export function TextAreaField({ label, error, hint, field_class, id: given_id, ...rest }: TextAreaProps) {
  const auto_id = useId();
  const id = given_id ?? auto_id;
  return (
    <div className={`field${error ? ' field_invalid' : ''}${field_class ? ` ${field_class}` : ''}`}>
      <textarea id={id} placeholder=" " aria-invalid={error ? true : undefined} aria-describedby={error || hint ? `${id}_msg` : undefined} {...rest} />
      <label htmlFor={id}>{label}</label>
      <Messages id={id} error={error} hint={hint} />
    </div>
  );
}

type SelectFieldProps = Common & SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode };

export function SelectField({ label, error, hint, field_class, id: given_id, children, ...rest }: SelectFieldProps) {
  const auto_id = useId();
  const id = given_id ?? auto_id;
  return (
    <div className={`field field_float field_icon_end${error ? ' field_invalid' : ''}${field_class ? ` ${field_class}` : ''}`}>
      <select id={id} aria-invalid={error ? true : undefined} aria-describedby={error || hint ? `${id}_msg` : undefined} {...rest}>
        {children}
      </select>
      <label htmlFor={id}>{label}</label>
      <Icon name="chevron_down" className="field_icon" />
      <Messages id={id} error={error} hint={hint} />
    </div>
  );
}

interface CheckProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: ReactNode;
}

export function CheckBox({ label, className, ...rest }: CheckProps) {
  return (
    <label className={`check${className ? ` ${className}` : ''}`}>
      <input type="checkbox" {...rest} />
      <span className="check_box" aria-hidden="true">
        <Icon name="check" size="0.9rem" />
      </span>
      <span>{label}</span>
    </label>
  );
}

export function Switch({ label, className, ...rest }: CheckProps) {
  return (
    <label className={`switch${className ? ` ${className}` : ''}`}>
      <input type="checkbox" role="switch" {...rest} />
      <span className="switch_track" aria-hidden="true" />
      <span>{label}</span>
    </label>
  );
}
