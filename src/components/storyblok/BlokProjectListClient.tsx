'use client';

import type { HTMLAttributes } from 'react';
import { useCallback, useId, useMemo, useRef, useState } from 'react';
import BlokProject from '../BlokProject';
import BlokFilter, {
  ProjectSortDirection,
  ProjectSortField,
} from '../BlokFilter';
import type { ProjectData } from '@/lib/fetch-projects';
import GrainyGradient from '@/components/GrainyGradient/GrainyGradient';
import BlokSidePanels from '@/components/BlokSidePanels/BlokSidePanels';
import styles from './BlokProjectListClient.module.sass';
import ThumbnailWrapper, {
  type ThumbnailWrapperEvent,
} from './ThumbnailWrapper';

interface BlokProjectListClientProps {
  projects: ProjectData[];
  editableProps?: HTMLAttributes<HTMLDivElement>;
}

const getTimeValue = (value?: string) => {
  if (!value) return 0;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? 0 : time;
};

// Sort by the first category, not the joined list: "branding, startup"
// should sit with branding, not after every other "b" combination.
const getCategoryValue = (categories?: string[]) =>
  categories?.[0]?.toLocaleLowerCase() || '';

const hasCategory = (project: ProjectData, category: string) =>
  (project.category || []).some(
    (item) => item.toLocaleLowerCase() === category.toLocaleLowerCase(),
  );

// Bring the filter back into view after a row's category reorders the list,
// but only when it has scrolled out of view above.
const scrollFilterIntoView = () => {
  const filter = document.querySelector<HTMLElement>('.blok-Filter');
  if (!filter || filter.getBoundingClientRect().top >= 0) return;
  const reduceMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches;
  filter.scrollIntoView({
    behavior: reduceMotion ? 'auto' : 'smooth',
    block: 'start',
  });
};

// Only the year of the date, so "03" doesn't match every March project.
const getSearchableText = (project: ProjectData) =>
  `${project.title || ''} ${project.year?.slice(0, 4) || ''} ${(project.category || []).join(' ')}`.toLocaleLowerCase();

const canUseHoverThumbnails = () =>
  window.matchMedia('(hover: hover) and (pointer: fine)').matches;

export default function BlokProjectListClient({
  projects,
  editableProps,
}: BlokProjectListClientProps) {
  const headingId = useId();
  const [sortField, setSortField] = useState<ProjectSortField>('year');
  const [sortDirection, setSortDirection] =
    useState<ProjectSortDirection>('desc');
  const [searchValue, setSearchValue] = useState('');
  const [pinnedCategory, setPinnedCategory] = useState<string | null>(null);
  // Sort arrows stay hidden until the visitor first sorts the list.
  const [hasSorted, setHasSorted] = useState(false);
  const [hoverEvent, setHoverEvent] = useState<ThumbnailWrapperEvent | null>(
    null,
  );
  const [leaveEvent, setLeaveEvent] = useState<ThumbnailWrapperEvent | null>(
    null,
  );
  const thumbnailEventIdRef = useRef(0);

  const handleSortChange = (field: ProjectSortField) => {
    setHasSorted(true);
    // A header click always leaves the pinned category view.
    if (pinnedCategory) {
      setPinnedCategory(null);
      setSortField(field);
      setSortDirection(field === 'year' ? 'desc' : 'asc');
      return;
    }

    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
      return;
    }

    setSortField(field);
    setSortDirection(field === 'year' ? 'desc' : 'asc');
  };

  // Clicking a row's category pins its projects to the top; clicking the
  // same category again unpins it and keeps the type of work sort.
  const handleCategoryClick = useCallback((category: string) => {
    setPinnedCategory((current) =>
      current?.toLocaleLowerCase() === category.toLocaleLowerCase()
        ? null
        : category,
    );
    setSortField('category');
    setSortDirection('asc');
    scrollFilterIntoView();
  }, []);

  const visibleProjects = useMemo(() => {
    const normalizedSearch = searchValue.trim().toLocaleLowerCase();
    const filtered = normalizedSearch
      ? projects.filter((project) =>
          getSearchableText(project).includes(normalizedSearch),
        )
      : projects;

    const sorted = [...filtered].sort((a, b) => {
      if (pinnedCategory) {
        const pinnedA = hasCategory(a, pinnedCategory);
        const pinnedB = hasCategory(b, pinnedCategory);
        if (pinnedA !== pinnedB) return pinnedA ? -1 : 1;
        // Pinned projects run newest first.
        if (pinnedA) return getTimeValue(b.year) - getTimeValue(a.year);
      }

      let comparison = 0;

      if (sortField === 'year') {
        comparison = getTimeValue(a.year) - getTimeValue(b.year);
      } else if (sortField === 'title') {
        comparison = (a.title || '').localeCompare(b.title || '', undefined, {
          sensitivity: 'base',
        });
      } else {
        comparison = getCategoryValue(a.category).localeCompare(
          getCategoryValue(b.category),
          undefined,
          { sensitivity: 'base' },
        );
        // Within one type of work, newest first in either direction.
        if (comparison === 0) {
          return getTimeValue(b.year) - getTimeValue(a.year);
        }
      }

      return sortDirection === 'asc' ? comparison : -comparison;
    });

    return sorted;
  }, [pinnedCategory, projects, searchValue, sortDirection, sortField]);
  const isSearching = searchValue.trim().length > 0;
  const hasNoSearchResults = isSearching && visibleProjects.length === 0;
  const firstThumbnailIndex = visibleProjects.findIndex(
    (project) => Boolean(project.thumbnail?.filename),
  );

  const createThumbnailEvent = useCallback((projectSlug: string) => {
    const id = thumbnailEventIdRef.current + 1;
    thumbnailEventIdRef.current = id;
    return { projectSlug, id };
  }, []);

  const showProjectThumbnail = useCallback((project: ProjectData) => {
    if (!canUseHoverThumbnails()) return;

    setHoverEvent(createThumbnailEvent(project.slug));
  }, [createThumbnailEvent]);

  const clearActiveProject = useCallback((projectSlug: string) => {
    setLeaveEvent(createThumbnailEvent(projectSlug));
  }, [createThumbnailEvent]);

  return (
    <>
      <BlokFilter
        sortField={sortField}
        sortDirection={sortDirection}
        showSortIndicator={hasSorted}
        onSortChange={handleSortChange}
        searchValue={searchValue}
        onSearchChange={setSearchValue}
        pinnedCategory={pinnedCategory}
      />
      <ThumbnailWrapper
        projects={visibleProjects}
        hoverEvent={hoverEvent}
        leaveEvent={leaveEvent}
      />
      <section
        className={`blok blok-Animate blok-ProjectList ${styles.projectList}`}
        {...editableProps}
        aria-labelledby={headingId}
      >
        <h2 id={headingId} className="visuallyHidden">Selected work</h2>
        <GrainyGradient variant="blok" />
        <BlokSidePanels />
        {hasNoSearchResults ? (
          <BlokProject title="No work found.." />
        ) : (
          visibleProjects.map((item, index) => (
            <BlokProject
              key={item.slug}
              slug={item.slug}
              year={item.year}
              title={item.title}
              draft={item.draft}
              category={item.category}
              thumbnail={item.thumbnail}
              thumbnailPriority={index === firstThumbnailIndex}
              stackTimelineItem
              external_link={item.external_link}
              activeCategory={pinnedCategory}
              onCategoryClick={handleCategoryClick}
              onProjectHover={() => showProjectThumbnail(item)}
              onProjectLeave={() => clearActiveProject(item.slug)}
            />
          ))
        )}
      </section>
    </>
  );
}
