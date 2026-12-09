'use client';

import { useId, useRef, useState } from 'react';
import IconSearch from '@/components/Icons/IconSearch';
import styles from './SearchInput.module.sass';

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
}

export default function SearchInput({ value, onChange }: SearchInputProps) {
  const fieldId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const hasValue = value.trim().length > 0;
  const isActive = isOpen || hasValue;

  // Clears and closes the field so focus never stays inside the hidden
  // input. Escape hands focus to the icon for keyboard users; a mouse click
  // just drops it, so the icon doesn't show a focus ring.
  const close = (returnFocus: boolean) => {
    onChange('');
    setIsOpen(false);
    if (returnFocus) triggerRef.current?.focus();
    else inputRef.current?.blur();
  };

  const handleToggle = () => {
    if (isActive) {
      close(false);
      return;
    }

    setIsOpen(true);
    inputRef.current?.focus();
  };

  // Leaving an empty field closes it; a field with a query stays open.
  const handleBlur = () => {
    if (!hasValue) setIsOpen(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') close(true);
  };

  return (
    <div className={styles.searchInput} data-active={isActive}>
      <input
        ref={inputRef}
        id={fieldId}
        className={styles.field}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onFocus={() => setIsOpen(true)}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        placeholder="Search"
        aria-label="Search projects"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="search"
        tabIndex={isActive ? 0 : -1}
      />
      <button
        ref={triggerRef}
        type="button"
        className={`icon cursorMagnetic ${styles.trigger}`}
        data-active
        // Keeps focus in the field while the icon is pressed, so its blur
        // doesn't close the field before the click lands.
        onMouseDown={(event) => event.preventDefault()}
        onClick={handleToggle}
        aria-label={
          hasValue ? 'Clear search' : isActive ? 'Close search' : 'Open search'
        }
        aria-expanded={isActive}
        aria-controls={fieldId}
      >
        <IconSearch />
      </button>
    </div>
  );
}
