'use client';

import BlokSidePanels from '@/components/BlokSidePanels/BlokSidePanels';
import ColorBurstText from '@/components/ColorBurstTypography/ColorBurstText';
import GrainyGradient from '@/components/GrainyGradient/GrainyGradient';
import IconArrow from '@/components/Icons/IconArrow';
import IconChevron from '@/components/Icons/IconChevron';
import Row from '@/components/Row';
import SearchInput from '@/components/SearchInput';
import styles from './BlokFilter.module.sass';

export type ProjectSortField = 'year' | 'title' | 'category';
export type ProjectSortDirection = 'asc' | 'desc';

interface BlokFilterProps {
  sortField: ProjectSortField;
  sortDirection: ProjectSortDirection;
  showSortIndicator?: boolean;
  onSortChange: (field: ProjectSortField) => void;
  searchValue: string;
  onSearchChange: (value: string) => void;
  // Category clicked in a project row: its projects are pinned to the top.
  pinnedCategory?: string | null;
}

export default function BlokFilter({
  sortField,
  sortDirection,
  showSortIndicator = true,
  onSortChange,
  searchValue,
  onSearchChange,
  pinnedCategory = null,
}: BlokFilterProps) {
  const isSortActive = (field: ProjectSortField) => sortField === field;

  // Up for ascending, down for descending. Hidden until the first sort, and
  // on "type of work" while a category is pinned: the label already names it.
  const sortIndicator = (field: ProjectSortField) =>
    showSortIndicator &&
    isSortActive(field) &&
    !(field === 'category' && pinnedCategory) ? (
      <span
        className={styles.sortIndicator}
        data-direction={sortDirection}
        aria-hidden="true"
      >
        <IconChevron />
      </span>
    ) : null;

  return (
    <div className={`blok blok-Filter blok-Animate ${styles.blokFilter}`}>
      <GrainyGradient variant="blok" />
      <BlokSidePanels />
      <Row>
        <div className="column column-Left">
          <button
            type="button"
            className={`column column-Year cursorInteract desktop ${styles.sortButton} hoverUnderlineTrigger`}
            data-active={isSortActive('year')}
            data-inactive={!isSortActive('year')}
            onClick={() => onSortChange('year')}
          >
            <span className="hoverUnderline">
              <ColorBurstText>year</ColorBurstText>
            </span>
            {sortIndicator('year')}
          </button>
          <div className="column column-Title mobile">
            <ColorBurstText>Selected work</ColorBurstText>
          </div>
          <button
            type="button"
            className={`column column-Project cursorInteract desktop ${styles.sortButton} hoverUnderlineTrigger`}
            data-active={isSortActive('title')}
            data-inactive={!isSortActive('title')}
            onClick={() => onSortChange('title')}
          >
            <span className="hoverUnderline">
              <ColorBurstText>selected work</ColorBurstText>
            </span>
            {sortIndicator('title')}
          </button>
        </div>
        <div className="column column-Right">
          <button
            type="button"
            className={`column column-Category cursorInteract ${styles.sortButton} hoverUnderlineTrigger`}
            data-active={isSortActive('category')}
            data-inactive={!isSortActive('category')}
            onClick={() => onSortChange('category')}
          >
            <span className="hoverUnderline">
              <ColorBurstText>
                {pinnedCategory
                  ? `type of work: ${pinnedCategory.toLocaleLowerCase()}`
                  : 'type of work'}
              </ColorBurstText>
            </span>
            {sortIndicator('category')}
          </button>
          <div className={`column column-Icons ${styles.iconWrapper}`}>
            <div className={`icon ${styles.icon}`}>
              <IconArrow />
            </div>
            <SearchInput value={searchValue} onChange={onSearchChange} />
          </div>
        </div>
      </Row>
    </div>
  );
}
