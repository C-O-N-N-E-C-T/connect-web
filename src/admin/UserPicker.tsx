/**
 * Searchable user picker (ARIA combobox + listbox) for the audit-log filters. The administrator
 * types a name or e-mail and picks a user; the form value becomes that user's id. A pasted UUID is
 * kept as typed, so records that are not users (e.g. victim records) can still be searched.
 */
import { useId, useMemo, useState, type Ref } from 'react';
import type { AdminUser } from '../services/adminApi';
import { roleLabel } from './labels';
import { matchesUser, userPickerText } from './userDirectory';
import { UUID_PATTERN } from './auditFilters';

const MAX_OPTIONS = 8;

export function UserPicker({
  id,
  name,
  value,
  users,
  onChange,
  onCommit,
  inputRef,
  describedBy,
  invalid,
  placeholder,
}: {
  id: string;
  name: string;
  /** A user id, a pasted id, or the text being typed. */
  value: string;
  users: readonly AdminUser[];
  onChange: (value: string) => void;
  /** Called when a user is picked from the list (the page applies the filter right away). */
  onCommit?: (value: string) => void;
  inputRef?: Ref<HTMLInputElement>;
  describedBy?: string;
  invalid?: boolean;
  placeholder?: string;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const selected = useMemo(() => {
    const key = value.trim().toLowerCase();
    return key === '' ? undefined : users.find((user) => user.id.toLowerCase() === key);
  }, [users, value]);
  const query = selected ? '' : value;
  const allMatches = useMemo(() => users.filter((user) => matchesUser(user, query)), [users, query]);
  const matches = allMatches.slice(0, MAX_OPTIONS);
  const showList = open && matches.length > 0;
  const pastedId = !selected && UUID_PATTERN.test(value.trim());

  function choose(user: AdminUser) {
    onChange(user.id);
    onCommit?.(user.id);
    setOpen(false);
    setActive(-1);
  }

  return (
    <div className="picker">
      <input
        ref={inputRef}
        id={id}
        name={name}
        type="text"
        role="combobox"
        autoComplete="off"
        spellCheck={false}
        placeholder={placeholder}
        aria-autocomplete="list"
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
        aria-invalid={invalid ? true : undefined}
        aria-describedby={describedBy}
        value={selected ? userPickerText(selected) : value}
        onChange={(event) => {
          onChange(event.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={(event) => {
          // A chosen user is replaced as a whole when the administrator starts typing.
          if (selected) event.target.select();
          setOpen(true);
        }}
        onBlur={() => {
          setOpen(false);
          setActive(-1);
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setOpen(true);
            setActive((current) => Math.min(current + 1, matches.length - 1));
          } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setActive((current) => Math.max(current - 1, 0));
          } else if (event.key === 'Enter' && showList && active >= 0) {
            event.preventDefault(); // pick the user instead of submitting the form
            choose(matches[active]);
          } else if (event.key === 'Escape' && showList) {
            event.preventDefault();
            setOpen(false);
            setActive(-1);
          }
        }}
      />
      {showList && (
        <div className="picker-popup">
          <ul id={listId} role="listbox" className="picker-list" aria-label="Kullanıcılar">
            {matches.map((user, index) => (
              <li
                key={user.id}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                className={index === active ? 'picker-option is-active' : 'picker-option'}
                // Keeps the focus in the input so onBlur does not close the list before the click.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(user)}
              >
                <span className="picker-name">{user.full_name ?? user.email ?? user.id}</span>
                <span className="picker-meta">
                  {[user.full_name ? user.email : null, roleLabel(user.role)].filter(Boolean).join(' · ')}
                </span>
              </li>
            ))}
          </ul>
          {allMatches.length > MAX_OPTIONS && (
            <p className="picker-more">{allMatches.length - MAX_OPTIONS} kişi daha var; aramayı daraltın.</p>
          )}
        </div>
      )}
      {open && !showList && query.trim() !== '' && (
        <p className="picker-empty" role="status">
          {pastedId ? 'Bu kayıt kimliğiyle aranacak.' : 'Eşleşen kullanıcı yok.'}
        </p>
      )}
    </div>
  );
}
