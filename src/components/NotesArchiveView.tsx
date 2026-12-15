import { useMemo, useState } from 'react';
import { FileText, Plus, Search, X } from 'lucide-react';
import type {
  ActivityMap,
  AppLanguage,
  DailyNoteSummary,
} from '../types/activity';
import {
  buildNoteId,
  formatDisplayDate,
  formatDuration,
  formatShortDate,
  isValidDateKey,
} from '../utils/activityStats';
import { getTranslations } from '../utils/i18n';
import { saveNote } from '../services/localStore';
import { DailyNotePanel } from './DailyNotePanel';

interface NotesArchiveViewProps {
  notes: DailyNoteSummary[];
  activityMap: ActivityMap;
  selectedNoteId: string;
  todayKey: string;
  notesDir: string;
  language: AppLanguage;
  onSelectNoteId: (noteId: string) => void;
  onNotesUpdated: (notes: DailyNoteSummary[]) => void;
}

export function NotesArchiveView({
  notes,
  activityMap,
  selectedNoteId,
  todayKey,
  notesDir,
  language,
  onSelectNoteId,
  onNotesUpdated,
}: NotesArchiveViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [newNoteDate, setNewNoteDate] = useState(todayKey);
  const [newNoteTitle, setNewNoteTitle] = useState('');
  const [creating, setCreating] = useState(false);
  const [createErrorKind, setCreateErrorKind] = useState<
    'invalidDate' | 'invalidName' | 'createFailed' | null
  >(null);
  const [focusToken, setFocusToken] = useState(0);

  const translations = getTranslations(language);
  const t = translations.notesArchive;
  const wordsUnit = translations.notePanel.wordsUnit;

  const existingIds = useMemo(() => new Set(notes.map((n) => n.id)), [notes]);

  const previewNoteId = useMemo(
    () => buildNoteId(newNoteDate, newNoteTitle),
    [newNoteDate, newNoteTitle]
  );
  const alreadyExists = previewNoteId ? existingIds.has(previewNoteId) : false;

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) =>
        n.date.includes(q) ||
        n.filename.toLowerCase().includes(q) ||
        n.preview.toLowerCase().includes(q)
    );
  }, [notes, searchQuery]);

  const createError =
    createErrorKind === 'invalidDate'
      ? t.invalidDateError
      : createErrorKind === 'invalidName'
        ? t.invalidNameError
        : createErrorKind === 'createFailed'
          ? t.createError
          : null;

  const handleOpenCreateForm = () => {
    setCreateErrorKind(null);
    setNewNoteDate(todayKey);
    setNewNoteTitle('');
    setCreateOpen((prev) => !prev);
  };

  const handleCreateNote = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateErrorKind(null);

    if (!isValidDateKey(newNoteDate)) {
      setCreateErrorKind('invalidDate');
      return;
    }

    const targetId = buildNoteId(newNoteDate, newNoteTitle);
    if (!targetId) {
      setCreateErrorKind('invalidName');
      return;
    }

    if (existingIds.has(targetId)) {
      onSelectNoteId(targetId);
      setFocusToken((token) => token + 1);
      setCreateOpen(false);
      return;
    }

    setCreating(true);
    try {
      const shortDate = formatShortDate(newNoteDate, language);
      const heading = newNoteTitle.trim()
        ? `${newNoteTitle.trim()} (${shortDate})\n\n`
        : t.defaultHeading(shortDate);

      const result = await saveNote(targetId, heading);
      onNotesUpdated(result.notes);
      onSelectNoteId(targetId);
      setFocusToken((token) => token + 1);
      setCreateOpen(false);
      setNewNoteTitle('');
    } catch {
      setCreateErrorKind('createFailed');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-[#f2f2f2] tracking-tight">
            {t.heading}
          </h2>
          <p className="mt-1 text-sm text-[#8c8c8c]">
            {t.subtitlePrefix}{' '}
            <span className="font-mono text-[#d4d4d4]">.txt</span>{' '}
            {t.subtitleSuffix}
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenCreateForm}
          aria-expanded={createOpen}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#28c244] text-[#07190b] hover:bg-[#32d450] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          {t.createBtn}
        </button>
      </div>

      {/* Inline New .txt Note Creation Bar */}
      {createOpen && (
        <form
          onSubmit={(e) => void handleCreateNote(e)}
          aria-label={t.createFormAria}
          className="rounded-xl bg-[#212121] border border-[#363636] p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[#f2f2f2]">
                {t.createHeading}
              </h3>
              <p className="mt-0.5 text-xs text-[#8c8c8c]">{t.createSubtitle}</p>
            </div>
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              aria-label={t.closeCreateAria}
              className="p-1.5 rounded-lg text-[#8c8c8c] hover:text-[#f2f2f2] hover:bg-[#2c2c2c] cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-4">
              <label
                htmlFor="new-note-date"
                className="block text-xs font-medium text-[#a3a3a3] mb-1.5"
              >
                {t.dateLabel}
              </label>
              <input
                id="new-note-date"
                type="date"
                max={todayKey}
                required
                value={newNoteDate}
                onChange={(e) => setNewNoteDate(e.target.value)}
                className="w-full rounded-lg bg-[#181818] border border-[#333333] px-3 py-2 text-xs font-mono text-[#f2f2f2] focus:outline-none focus:border-[#28c244] cursor-pointer"
              />
            </div>

            <div className="sm:col-span-5">
              <label
                htmlFor="new-note-title"
                className="block text-xs font-medium text-[#a3a3a3] mb-1.5"
              >
                {t.titleLabel}
              </label>
              <input
                id="new-note-title"
                type="text"
                maxLength={60}
                value={newNoteTitle}
                onChange={(e) => setNewNoteTitle(e.target.value)}
                placeholder={t.titlePlaceholder}
                className="w-full rounded-lg bg-[#181818] border border-[#333333] px-3 py-2 text-xs text-[#f2f2f2] placeholder:text-[#666666] focus:outline-none focus:border-[#28c244]"
              />
            </div>

            <div className="sm:col-span-3 flex items-center gap-2">
              <button
                type="submit"
                disabled={creating || !previewNoteId}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#28c244] text-[#07190b] hover:bg-[#32d450] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                {creating
                  ? t.creatingBtn
                  : alreadyExists
                    ? t.openExistingBtn
                    : t.createFileBtn}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#8c8c8c]">
              {t.filenamePreview}{' '}
              <span className="font-mono text-[#d4d4d4]">
                {previewNoteId ? `${previewNoteId}.txt` : '---'}
              </span>
            </span>

            {createError ? (
              <span className="text-[#f87171]" role="alert">
                {createError}
              </span>
            ) : alreadyExists ? (
              <span className="text-[#d97706]">{t.existsNotice}</span>
            ) : null}
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Searchable .txt files list */}
        <aside
          aria-label={t.listAria}
          className="lg:col-span-4 rounded-xl bg-[#212121] border border-[#2f2f2f] flex flex-col overflow-hidden"
        >
          <div className="p-3.5 border-b border-[#2b2b2b]">
            <label htmlFor="notes-search-input" className="sr-only">
              {t.searchAria}
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#737373] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="notes-search-input"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full rounded-lg bg-[#181818] border border-[#2f2f2f] pl-9 pr-3 py-2 text-xs text-[#f2f2f2] placeholder:text-[#666666] focus:outline-none focus:border-[#28c244]"
              />
            </div>
            <p className="mt-2 text-[11px] text-[#737373] tabular-nums">
              {t.filesCount(filteredNotes.length, notes.length)}
            </p>
          </div>

          <div className="flex-1 overflow-y-auto max-h-[520px] divide-y divide-[#292929]">
            {filteredNotes.length === 0 ? (
              <div className="p-6 text-center">
                <FileText
                  className="w-7 h-7 text-[#525252] mx-auto mb-2"
                  aria-hidden="true"
                />
                <p className="text-xs text-[#8c8c8c]">
                  {notes.length === 0 ? t.emptyNoFiles : t.emptyNoMatch}
                </p>
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="mt-3 px-3 py-1.5 rounded-md text-xs font-medium bg-[#2a2a2a] text-[#d4d4d4] hover:text-[#f2f2f2] cursor-pointer"
                  >
                    {t.clearFilter}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCreateOpen(true)}
                    className="mt-3 inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#28c244] text-[#07190b] hover:bg-[#32d450] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    {t.createFirst}
                  </button>
                )}
              </div>
            ) : (
              filteredNotes.map((item) => {
                const isSelected = item.id === selectedNoteId;
                const activeSec = activityMap[item.date]?.activeSeconds ?? 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectNoteId(item.id)}
                    className={[
                      'w-full text-left px-4 py-3.5 transition-colors cursor-pointer block',
                      isSelected ? 'bg-[#2a2a2a]' : 'hover:bg-[#262626]',
                    ].join(' ')}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={[
                          'text-xs font-mono font-semibold truncate',
                          isSelected ? 'text-[#28c244]' : 'text-[#f2f2f2]',
                        ].join(' ')}
                      >
                        {item.filename}
                      </span>
                      <span className="text-[11px] font-mono text-[#8c8c8c] tabular-nums shrink-0">
                        {formatDuration(activeSec, false, language)}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#737373]">
                      {formatDisplayDate(item.date, language)} · {item.wordCount}{' '}
                      {wordsUnit}
                    </p>
                    <p className="mt-1.5 text-xs text-[#a3a3a3] line-clamp-2 leading-relaxed">
                      {item.preview}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right: Full Editor */}
        <div className="lg:col-span-8 min-h-[520px]">
          <DailyNotePanel
            noteId={selectedNoteId}
            notesDir={notesDir}
            language={language}
            onNotesUpdated={onNotesUpdated}
            focusToken={focusToken}
          />
        </div>
      </div>
    </div>
  );
}
